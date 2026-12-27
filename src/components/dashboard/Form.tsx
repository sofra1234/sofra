"use client";

import { useFormStatus } from "react-dom";

import type { ActionResult } from "@/server/actions/result";

/**
 * Form primitives for the dashboard.
 *
 * Deliberately plain. This is a tool somebody uses at the end of a shift,
 * standing up, on a tablet with one hand — so the controls are large, the
 * labels are always visible rather than floating, and nothing animates.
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
    primary: "bg-brand-forest text-brand-ivory hover:opacity-90",
    secondary:
      "border border-line bg-surface text-brand-forest hover:bg-brand-limestone",
    danger: "border border-critical/40 bg-surface text-critical hover:bg-critical/5",
    quiet: "text-ink-muted hover:text-brand-forest underline underline-offset-4",
  }[variant];

  const base =
    variant === "quiet"
      ? "text-sm"
      : "inline-flex min-h-tap items-center justify-center rounded-button px-4 py-2.5 text-sm font-medium";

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
      className={`${base} ${styles} transition-opacity disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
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
        className="mt-1.5 w-full rounded-button border border-line bg-surface px-3 py-2.5 text-base text-ink transition-colors placeholder:text-ink-subtle focus:border-brand-forest"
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
      className={`text-sm ${isError ? "text-critical" : "text-positive"}`}
    >
      {result.status === "error" ? result.message : (result.message ?? "Saved.")}
    </p>
  );
}
