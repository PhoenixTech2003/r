import { ConvexError } from "convex/values";

/** A message that's safe to show people. Server errors thrown with ConvexError carry one. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Try again."): string {
  if (err instanceof ConvexError && typeof err.data === "string") return err.data;
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message || fallback;
  }
  return fallback;
}
