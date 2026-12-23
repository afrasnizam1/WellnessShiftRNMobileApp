/**
 * Wellness Labs quantum toolkit (experimental, on-device, £0).
 *
 *  - statevector.ts      exact simulator of genuine gates (H, RX, RZ, RZZ), ≤12 qubits
 *  - qubo.ts             problem format + exact classical solver (the production baseline)
 *  - circuit.ts          gate-level QAOA circuits (drawn in Labs, cross-checked with Qiskit)
 *  - qaoa.ts             hybrid QAOA loop (simulated quantum circuit + classical optimiser)
 *  - dailyPlanProblem.ts the daily plan written as one explicit cost function
 *
 * Labels to use anywhere this is shown: "classical (exact)", "simulated quantum circuit
 * (on this phone)". Never "quantum hardware", never "quantum-powered recommendations".
 */
export * from './statevector';
export * from './qubo';
export * from './circuit';
export * from './nelderMead';
export * from './qaoa';
export * from './dailyPlanProblem';
