"use client";

import { useActionState } from "react";

import { ActionMessage, Field, SubmitButton } from "@/components/dashboard/Form";
import { createBranch } from "@/server/actions/tables";
import { idle } from "@/server/actions/result";

export function AddBranchForm() {
  const [result, action] = useActionState(createBranch, idle);

  return (
    <form action={action} className="rounded-card border border-line bg-surface p-6">
      <h3 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
        <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
        Add a branch
      </h3>
      <p className="mt-1.5 text-sm text-ink-muted">
        A branch has its own tables, its own codes and its own prices.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" required placeholder="Abdoun" />
        <Field label="Name in Arabic" name="nameArabic" dir="rtl" placeholder="عبدون" />
        <Field label="City" name="city" required placeholder="Amman" />
        <Field label="Address" name="addressLine" placeholder="Abdoun Circle" />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <SubmitButton>Add branch</SubmitButton>
        <ActionMessage result={result} />
      </div>
    </form>
  );
}
