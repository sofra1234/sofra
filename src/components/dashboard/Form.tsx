"use client";

import { useFormStatus } from "react-dom";

import type { ActionResult } from "@/server/actions/result";

/**
 * Form primitives for the dashboard.
 *
 * Deliberately plain. This is a tool somebody uses at the end of a shift,
 * standing up, on a tablet with one hand — so the controls are large, the
 * labels are always visible rather than floating, and nothing animates.
 *
 * Square corners and a two-pixel border throughout. Anything you can
 * press looks pressable from across the room; anything that only shows
 * you something does not. The old version leaned on underlined text for
 * destructive actions, which is the opposite of that.
 */

export function SubmitButton({
  children,
  variant = "primary",
  confirm,
  className = "",
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "danger" | "quiet";
  /** Shown in a confirm dialog before the action runs. Omit for safe actions. */
  confirm?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();

  const styles = {
    primary:
      "border-2 border-brand-forest bg-brand-forest text-brand-ivory hover:bg-brand-olive hover:border-brand-olive",
    secondary:
      "border-2 border-brand-forest bg-surface text-brand-forest hover:bg-brand-forest hover:text-brand-ivory",
    danger:
      "border-2 border-critical bg-surface text-critical hover:bg-critical hover:text-brand-ivory",
    quiet:
      "border-2 border-brand-sand bg-surface text-ink-muted hover:border-brand-forest hover:text-brand-forest",
  }[variant];

  const base =
    "inline-flex min-h-tap items-center justify-center px-4 py-2.5 text-sm font-semibold";

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(event) => {
        // A native confirm is the right tool here: it cannot be missed, it
        // is keyboard accessible for free, and it blocks the submit.
        if (confirm && !window.confirm(confirm)) {
          event.preventDefault();
        }
      }}
      className={`${base} ${styles} transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required = false,
  hint,
  placeholder,
  dir,
  inputMode,
  min,
  max,
  className = "",
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  type?: string;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  dir?: "ltr" | "rtl";
  inputMode?: "text" | "numeric" | "decimal" | "email";
  min?: number;
  max?: number;
  className?: string;
}) {
  const id = `${name}-${label.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-brand-forest">
        {label}
        {required ? null : (
          <span className="ms-1.5 text-xs font-normal text-ink-subtle">(optional)</span>
        )}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
        dir={dir}
        inputMode={inputMode}
        min={min}
        max={max}
        className="mt-1.5 min-h-tap w-full border-2 border-brand-sand bg-surface px-3 py-2.5 text-base text-ink transition-colors placeholder:text-ink-subtle focus:border-brand-forest focus:outline-none"
      />
      {hint ? <p className="mt-1.5 text-xs text-ink-subtle">{hint}</p> : null}
    </div>
  );
}

/** Whatever the last action said, announced to screen readers as it changes. */
export function ActionMessage({ result }: { result: ActionResult }) {
  if (result.status === "idle") {
    return <p role="status" aria-live="polite" className="sr-only" />;
  }

  const isError = result.status === "error";

  return (
    <p
      role="status"
      aria-live="polite"
      className={`border-s-4 ps-3 text-sm font-medium ${
        isError ? "border-critical text-critical" : "border-positive text-positive"
      }`}
    >
      {result.status === "error" ? result.message : (result.message ?? "Saved.")}
    </p>
  );
}
