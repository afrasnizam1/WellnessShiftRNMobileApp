# Wellness Labs: quantum experiments (phases 1 and 2)

Status: **experimental, not used by the app.** Nothing in production calls this code yet.
Cost: **£0**. No new app packages, no servers, no paid APIs, no quantum hardware.
Data: **synthetic only.** Everything runs on the phone or on a developer Mac; no health data leaves the device.

## What was built

| Piece | Where | What it is |
|---|---|---|
| State-vector simulator | `src/quantum/statevector.ts` | Exact simulation of real gates (H, RX, RZ, RZZ) on up to 12 qubits (64 KB). No randomness: probabilities are \|amplitude\|². Qiskit bit order. |
| Problem format + exact solver | `src/quantum/qubo.ts` | QUBO / Ising forms; `solveExact` checks every option (≤4096). This is the classical baseline and the production-grade answer. |
| QAOA circuits | `src/quantum/circuit.ts` | Gate-level QAOA (what Labs will draw and what Qiskit rebuilds). |
| Hybrid QAOA | `src/quantum/qaoa.ts`, `nelderMead.ts` | Simulated quantum circuit + classical optimiser (grid, then Nelder–Mead; INTERP start for deeper layers). Deterministic. |
| Daily plan as optimisation | `src/quantum/dailyPlanProblem.ts` | Today's plan intent written as one cost over the same candidates the generator uses. |
| Tests | `src/quantum/quantum.test.ts` | Gates, bit order, Ising conversion, exact solver, gate path vs fast path, QAOA sanity, plan model. |
| Qiskit cross-check | `research/quantum/validate_qiskit.py` | Rebuilds our circuits in Qiskit and Qiskit Aer and compares probabilities. |
| Benchmark | `scripts/quantum/benchmarkDailyPlan.ts` | Current generator vs exact optimum vs QAOA on 200 synthetic users × 7 days. |

Labels to use wherever results are shown: **classical (exact)**, **classical (current rules)**, **simulated quantum circuit (on this phone)**. Never "quantum hardware", "quantum-powered" or "quantum advantage".

## Phase 1 result: the simulator matches Qiskit

`python3 research/quantum/validate_qiskit.py` (Qiskit 2.6.3, Qiskit Aer 0.18.4, NumPy 2.5.3, SciPy 1.18.1):

| Case | Qubits | Gates | Depth | Max \|Δp\| |
|---|---|---|---|---|
| random, p=3 | 2 | 17 | 10 | 4.4e-16 |
| random, p=1 | 3 | 11 | 5 | 4.3e-15 |
| random, p=2 | 4 | 24 | 7 | 4.4e-16 |
| random, p=3 | 5 | 44 | 16 | 3.9e-16 |
| random, p=1 | 6 | 23 | 6 | 6.5e-16 |
| random, p=3 | 8 | 101 | 28 | 8.3e-17 |
| random, p=2 | 10 | 108 | 29 | 1.2e-16 |
| **daily plan (synthetic user), p=2** | **12** | **192** | **49** | **8.0e-17** |

**PASS.** Qiskit, Qiskit Aer, our gate-by-gate path and the fast path the app would use all agree to rounding error (tolerance 1e-9).

## Phase 2 result: the daily plan benchmark

Run with `node scripts/quantum/run.mjs scripts/quantum/benchmarkDailyPlan.ts` (200 seeded synthetic users × 7 days; raw numbers in `research/quantum/benchmark-daily-plan.json`).

### The plan model (`dailyPlanProblem.ts`)

The candidates are the 10 category quick actions from `planGenerator.ts`, plus up to 2 open care-plan tasks. That makes 10–12 variables, so 10–12 qubits. The solver picks exactly k tasks: 2 for beginners or 3 or fewer training days a week, otherwise 3 (the same rule as today). The cost rewards:

- the area's gap below 10, weighted by task strength
- the primary goal (×1.5)
- care-plan tasks (always worth more than self-guided ones)

It charges a small time cost, an overlap cost for two tasks on the same or a related area (for example stress + mindfulness), and an optional cost for repeating yesterday's area. **These weights are modelling choices, not clinical claims.**

### Current generator vs exact optimum (classical vs classical)

"Before fix" is the generator as it was; "after fix" is the generator with the priority fix (below).

| Metric | Current rules, before fix | Current rules, after fix | Exact optimum |
|---|---|---|---|
| Score under the model (higher is better) | 0.94 | 1.06 | **1.51** |
| Need covered (sum of the chosen areas' gaps) | 0.76 | 0.95 | **1.17** |
| Plan includes the user's lowest area | 21.9% | **84.5%** | 63.4% |
| Plan includes the goal area | 69.8% | **96.0%** | 71.1% |
| Overlapping pairs per plan | 0.40 | 0.43 | **0.01** |
| Minutes per plan | 15.9 | 16.3 | 14.6 |
| Distinct tasks per week | **7.9** | 5.7 | 4.1 |
| Days repeating an area from yesterday | 79.6% | 93.0% | **43.2%** |
| Time to solve | — | — | 0.46 ms |

What this means:

1. **The current generator had a real flaw, now fixed.** It put the lowest area and the goal area in the *third* slot. That slot was then overwritten by the goal, or cut for anyone who gets only 2 tasks (beginners, ≤3 training days). With scores of Social 2/10 and everything else at 6 or above:
   - With no goal: fitness, mindfulness, **social**
   - With a sleep goal: fitness, mindfulness, sleep (**social dropped**)
   - As a beginner: fitness, mindfulness (**social and the goal both dropped**)

   **Fix** (`planGenerator.ts`): order the areas goal → lowest → today's rotation, so the task limit cuts from the end. A sleep-goal beginner now gets sleep, social. Tests are in `planGenerator.test.ts`. **Trade-off:** goal and lowest area now come back most days, so weekly variety falls (7.9 → 5.7 distinct tasks).
2. **The exact optimiser still covers needs best** and almost never doubles up on the same area (for example stress + mindfulness). By construction it is optimal *for this model*. That is a fair improvement only if you agree the model states your intent. It includes the lowest and goal areas less often than the fixed rules because it trades them off against overall need.
3. **The optimiser is the least varied across a week** (4.1 distinct tasks): with a one-day memory it alternates between two plans. A longer memory (for example "not in the last 3 days") would fix this. Tune it before any production switch.

### QAOA vs the exact optimum (simulated quantum vs classical)

Run on the same plan problems: 280 runs per depth, 10–12 qubits.

| | QAOA p=1 | QAOA p=2 |
|---|---|---|
| Circuit | ~81 gates (49 two-qubit), depth ~21 | ~151 gates (99 two-qubit), depth ~41 |
| Approximation ratio, mean (min) | 0.88 (0.84) | 0.93 (0.90) |
| P(measuring the optimal plan) | 0.1% | 0.5% |
| P(measuring exactly k tasks) | 14.2% | 37.6% |
| Most likely result is the optimum | 25.0% | 27.9% |
| Time per run (Node on a server; phone likely 2–5× slower) | 15 ms (max 62) | 38 ms (max 224) |
| Circuit evaluations | 201 | 367 |

Honest reading:

- **QAOA does not beat the classical solver here, and was not expected to.** The exact solver is about 30–80× faster and always right.
- The approximation ratio looks high partly because the "exactly k" penalty makes the worst assignments very bad. **P(optimal) and P(feasible) are the more meaningful numbers, and they are low.** This is a known weakness of standard QAOA with penalty terms.
- Depth 2 is clearly better than depth 1 on every measure, as theory predicts.
- Everything fits comfortably on a phone: at most 12 qubits, 64 KB of state, tens of milliseconds.

## Phase 3: Wellness Labs screen

**Where:** Analytics tab → **Wellness Labs · Experimental** card at the bottom of the dashboard (`src/screens/analytics/WellnessLabsScreen.tsx`). It sits in Analytics because it works on the user's own data, but the tab keeps its name, so the reliable analytics aren't labelled experimental. It's opt-in: nothing runs until the user taps **Run experiment**. It uses the user's own plan inputs (score, goal, care plan, experience level), or clearly labelled demo scores if they haven't done the assessment. Runs are capped at 3 seconds, nothing is saved, and the real daily plan is untouched. If a run fails, the screen says so and the rest of the app is unaffected.

**It shows:**
- **The problem:** pick k of n tasks, n qubits, and each task's value today.
- **The classical (exact) answer:** the plan, how many options were checked, and the time taken.
- **The simulated quantum circuit (QAOA):** qubits, layers, gates, two-qubit gates, depth, run time, approximation ratio, P(best plan) and P(valid plan), each shown next to **what random guessing would score**.
- **The 8 most likely measurement outcomes:** best plan, valid plan, or rule-breaking.
- **A drawing of the circuit's first layer.**
- **An honest note:** no quantum advantage is claimed.

**First run on a real account** (iPhone 17 Pro Simulator, Debug build; 12 candidates including 2 care-plan tasks, so 12 qubits):

| | Classical (exact) | QAOA, 2 layers | Random guessing |
|---|---|---|---|
| Answer | Wind-down · Boundary · Care: Shoulder Pain | — | — |
| Time | 0.26 ms (4,096 options) | ~1.7 s, 364 circuit runs | — |
| P(best plan) | 100% | 0.22% | 0.05% |
| P(valid 3-task plan) | 100% | 25.9% | 5.4% |
| Circuit | — | 192 gates (132 two-qubit) | — |

QAOA beats random guessing about 4–5× but is far from useful as a solver. Its single most likely outcome is "all 12 tasks" (2.4%), a known side effect of the standard mixer with a large "exactly k" penalty. That is why the XY-mixer idea under Recommendations is the next research step.

## Recommendations

1. ~~Fix the generator's lowest-area / goal bug.~~ **Done.** Consider adding a little rotation for 2-task users so they don't see the same two areas every day.
2. **Optionally switch production to the exact optimiser**, after adding a 3-day variety memory and re-running this benchmark. It is classical, instant and explainable.
3. ~~Labs (phase 3).~~ **Done:** see above.
4. **Next research step:** an XY-mixer / Dicke-state QAOA that only ever explores "exactly k tasks". It removes the penalty and should raise P(feasible) to 100% and P(optimal) a lot. It's still classical-simulated and still no advantage claim.

## How to re-run

```bash
npm run quantum:test        # unit tests (Jest)
npm run quantum:benchmark   # phase 2 benchmark → research/quantum/benchmark-daily-plan.json
npm run quantum:cases       # export circuits for the Qiskit check
python3 -m pip install -r research/quantum/requirements.txt
npm run quantum:qiskit      # Qiskit / Aer cross-check (needs the line above once)
```
