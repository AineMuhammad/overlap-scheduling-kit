import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { AppError } from "@/lib/errors";

/** Runs a server action body, turning expected failures into a typed result for the UI. */
export async function runAction<T>(body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error: error.message, code: error.code, fields: error.fields };
    console.error("[action] unexpected error", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
