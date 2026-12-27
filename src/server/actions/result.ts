import { isDomainError } from "@/domain/errors";

// Not marked server-only: client components import `idle` and the
// ActionResult type to seed useActionState. Nothing here touches a secret
// or the store, so it is safe in either place.

/**
 * What a form action hands back.
 *
 * Server actions are called from `useActionState`, so they must return
 * rather than throw: a thrown error in a form action shows the error
 * overlay in development and a blank screen in production, and the person
 * loses what they typed either way.
 */
export type ActionResult =
  | { status: "idle" }
  | { status: "success"; message?: string }
  | { status: "error"; message: string; field?: string };

export const idle: ActionResult = { status: "idle" };

export function failure(message: string, field?: string): ActionResult {
  return field ? { status: "error", message, field } : { status: "error", message };
}

export function success(message?: string): ActionResult {
  return message ? { status: "success", message } : { status: "success" };
}

/**
 * Turn a thrown error into something safe to render.
 *
 * A DomainError's internal message is written for an operator, not a
 * guest — but these actions are only reachable by a signed-in member of
 * the restaurant's own staff, and "that label is already taken" is far
 * more use to them than "something went wrong". Anything else is reported
 * generically and logged.
 */
export function fromThrown(error: unknown, fallback: string): ActionResult {
  if (isDomainError(error)) {
    return failure(error.message);
  }

  console.error("Unhandled action error", error);
  return failure(fallback);
}

/** Read a required text field, trimmed. */
export function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** Read an optional text field: empty becomes null, not "". */
export function optionalText(form: FormData, name: string): string | null {
  const value = text(form, name);
  return value === "" ? null : value;
}
