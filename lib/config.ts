/*
 * Shared client configuration.
 */

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

/*
 * The application has no sign-in yet; the active field
 * operator is fixed for this deployment.
 */
export const OPERATOR = {
  id: "OP-1042",
  unit: "Hyderabad Unit",
  initials: "OP",
} as const;
