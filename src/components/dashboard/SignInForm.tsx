"use client";

import { useActionState } from "react";

import { ActionMessage, Field, SubmitButton } from "@/components/dashboard/Form";
import { signIn } from "@/server/actions/auth";
import { idle } from "@/server/actions/result";

export function SignInForm() {
  const [result, action] = useActionState(signIn, idle);

  return (
    <form action={action} className="space-y-5">
      <Field
        label="Email"
        name="email"
        type="email"
        inputMode="email"
        dir="ltr"
        required
      />
      <Field label="Password" name="password" type="password" required />

      <ActionMessage result={result} />

      <SubmitButton className="w-full">Sign in</SubmitButton>
    </form>
  );
}
