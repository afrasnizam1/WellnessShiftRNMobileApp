"""
Cross-check the Wellness Labs TypeScript quantum simulator against Qiskit and Qiskit Aer.

For every circuit in cases.json (written by scripts/quantum/exportValidationCases.ts):
  1. rebuild the same gates in Qiskit (H, RX, RZ, RZZ; Qiskit's own gate definitions),
  2. compute exact probabilities with qiskit.quantum_info.Statevector,
  3. compute them again with the Qiskit Aer statevector simulator,
  4. compare with the probabilities from both TypeScript paths (gate-by-gate and the fast
     diagonal-phase path the app uses).

Runs locally, free (Apache-2.0). No data leaves the machine; the problems are synthetic.

    python3 -m pip install -r research/quantum/requirements.txt
    python3 research/quantum/validate_qiskit.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator

TOL = 1e-9
HERE = Path(__file__).resolve().parent


def build(case: dict) -> QuantumCircuit:
    qc = QuantumCircuit(case["n"])
    for g in case["circuit"]["gates"]:
        op = g["op"]
        if op == "h":
            qc.h(g["q"])
        elif op == "rx":
            qc.rx(g["theta"], g["q"])
        elif op == "rz":
            qc.rz(g["theta"], g["q"])
        elif op == "rzz":
            qc.rzz(g["theta"], g["q"][0], g["q"][1])
        else:
            raise ValueError(f"unknown gate {op}")
    return qc


def main() -> int:
    data = json.loads((HERE / "cases.json").read_text())
    sim = AerSimulator(method="statevector")
    worst = 0.0
    rows = []
    for case in data["cases"]:
        qc = build(case)
        exact = Statevector.from_instruction(qc).probabilities()  # little-endian, same as ours

        aer_qc = qc.copy()
        aer_qc.save_statevector()
        aer_sv = sim.run(transpile(aer_qc, sim)).result().get_statevector()
        aer = np.abs(np.asarray(aer_sv)) ** 2

        ts_gate = np.asarray(case["probabilities"])
        ts_fast = np.asarray(case["fastProbabilities"])
        d = max(
            np.max(np.abs(exact - ts_gate)),
            np.max(np.abs(exact - ts_fast)),
            np.max(np.abs(aer - ts_gate)),
        )
        worst = max(worst, d)
        rows.append((case["name"], case["n"], qc.size(), qc.depth(), d))

    print(f"{'case':34} {'qubits':>6} {'gates':>6} {'depth':>6}  max |Δp|")
    for name, n, size, depth, d in rows:
        print(f"{name:34} {n:6d} {size:6d} {depth:6d}  {d:.2e}  {'OK' if d < TOL else 'FAIL'}")
    ok = worst < TOL
    print(f"\n{'PASS' if ok else 'FAIL'}: worst difference {worst:.2e} (tolerance {TOL:g})")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
