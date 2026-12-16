/**
 * Set to true ONLY while scripts/run-ios-sim-only.command builds the simulator app with
 * the local test backend; the script writes it back to false when the build finishes.
 * Phone / store builds always see false, so they always use the live Firebase project.
 */
export const LOCAL_BACKEND_BUILD = false;
