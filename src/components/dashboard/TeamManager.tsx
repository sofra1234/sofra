"use client";

import { useActionState, useState } from "react";

import { ActionMessage, Field, SubmitButton } from "@/components/dashboard/Form";
import type { Branch, StaffAccount } from "@/domain/tenancy/types";
import {
  createStaffAccount,
  deleteStaffAccount,
  resetStaffPassword,
  updateStaffRole,
} from "@/server/actions/staff";
import { idle } from "@/server/actions/result";

/**
 * The team.
 *
 * Roles are described by what they let someone do, not by their name. An
 * owner picking between "manager" and "staff" should not have to guess,
 * and the words mean different things in different restaurants.
 */

const roleDescriptions: Record<string, string> = {
  owner: "Everything, including the team and settings",
  manager: "Tables, codes, menu and prices",
  staff: "See the floor only",
};

/** Darkest for the most access, so a glance down the list reads as a ladder. */
const roleBadges: Record<string, string> = {
  owner: "bg-brand-forest text-brand-ivory",
  manager: "bg-brand-olive/15 text-brand-olive",
  staff: "bg-brand-sage/25 text-brand-forest",
};

function RoleSelect({
  name,
  defaultValue,
  id,
}: {
  name: string;
  defaultValue: string;
  id: string;
}) {
  return (
    <select
      id={id}
      name={name}
      defaultValue={defaultValue}
      className="min-h-tap border-2 border-brand-sand bg-surface px-3 py-2 text-sm text-brand-forest"
    >
      {Object.entries(roleDescriptions).map(([role, description]) => (
        <option key={role} value={role}>
          {role} — {description}
        </option>
      ))}
    </select>
  );
}

function AddMemberForm({ branches }: { branches: readonly Branch[] }) {
  const [result, action] = useActionState(createStaffAccount, idle);

  return (
    <form action={action} className="border-2 border-brand-sand bg-surface p-6">
      <h2 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
        <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
        Add someone
      </h2>
      <p className="mt-1.5 text-sm text-ink-muted">
        You set their password and tell it to them yourself. There is no email yet.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" required />
        <Field label="Email" name="email" type="email" dir="ltr" required />
        <Field
          label="Password"
          name="password"
          type="password"
          required
          hint="At least 12 characters."
        />

        <div>
          <label htmlFor="new-role" className="block text-sm font-medium text-brand-forest">
            What they can do
          </label>
          <div className="mt-1.5">
            <RoleSelect id="new-role" name="role" defaultValue="manager" />
          </div>
        </div>

        {branches.length > 1 ? (
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium text-brand-forest">
              Branches
              <span className="ms-1.5 text-xs font-normal text-ink-subtle">
                (leave all unticked for every branch)
              </span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-4">
              {branches.map((branch) => (
                <label key={branch.id} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    name="branchIds"
                    value={branch.id}
                    className="h-4 w-4 rounded border-line"
                  />
                  {branch.name}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <SubmitButton>Add them</SubmitButton>
        <ActionMessage result={result} />
      </div>
    </form>
  );
}

function MemberRow({
  account,
  isYou,
}: {
  account: StaffAccount;
  isYou: boolean;
}) {
  const [resetting, setResetting] = useState(false);
  const [roleResult, changeRole] = useActionState(updateStaffRole, idle);
  const [passwordResult, resetPassword] = useActionState(resetStaffPassword, idle);
  const [deleteResult, remove] = useActionState(deleteStaffAccount, idle);

  const lastResult = [roleResult, passwordResult, deleteResult].find(
    (result) => result.status !== "idle",
  );

  return (
    <li className="dash-row border-t-2 border-brand-sand first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
        <div className="min-w-[12rem] flex-1">
          <p className="font-medium text-brand-forest">
            {account.name}
            <span
              className={`ms-2 rounded-full px-2 py-0.5 text-xs font-normal capitalize ${
                roleBadges[account.role] ?? "bg-brand-limestone text-ink-subtle"
              }`}
            >
              {account.role}
            </span>
            {isYou ? (
              <span className="ms-1.5 rounded-full border border-brand-saffron/50 bg-brand-saffron/15 px-2 py-0.5 text-xs font-normal text-brand-forest">
                You
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-xs text-ink-subtle" dir="ltr">
            {account.email}
          </p>
          <p className="mt-0.5 text-xs text-ink-subtle">
            {account.lastSignedInAt
              ? `Last signed in ${new Date(account.lastSignedInAt).toLocaleDateString("en-GB")}`
              : "Has not signed in yet"}
          </p>
        </div>

        <form action={changeRole} className="flex items-center gap-2">
          <input type="hidden" name="id" value={account.id} />
          <RoleSelect
            id={`role-${account.id}`}
            name="role"
            defaultValue={account.role}
          />
          <SubmitButton variant="secondary">Save</SubmitButton>
        </form>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setResetting((open) => !open)}
            className="inline-flex min-h-tap items-center border-2 border-brand-sand px-4 text-sm font-semibold text-brand-forest transition-colors hover:border-brand-forest"
          >
            {resetting ? "Cancel" : "Change password"}
          </button>

          {isYou ? null : (
            <form action={remove}>
              <input type="hidden" name="id" value={account.id} />
              <SubmitButton
                variant="quiet"
                confirm={`Remove ${account.name}? They will not be able to sign in.`}
                className="text-critical hover:text-critical"
              >
                Remove
              </SubmitButton>
            </form>
          )}
        </div>
      </div>

      {resetting ? (
        <form
          action={resetPassword}
          onSubmit={() => setResetting(false)}
          className="flex flex-wrap items-end gap-3 border-t-2 border-brand-sand bg-brand-limestone/30 px-5 py-4"
        >
          <input type="hidden" name="id" value={account.id} />
          <Field
            label={`New password for ${account.name}`}
            name="password"
            type="password"
            required
            className="min-w-[16rem] flex-1"
          />
          <SubmitButton>Change it</SubmitButton>
        </form>
      ) : null}

      {lastResult ? (
        <div className="px-5 pb-3">
          <ActionMessage result={lastResult} />
        </div>
      ) : null}
    </li>
  );
}

export function TeamManager({
  accounts,
  branches,
  currentAccountId,
}: {
  accounts: readonly StaffAccount[];
  branches: readonly Branch[];
  currentAccountId: string;
}) {
  return (
    <div className="space-y-6">
      <AddMemberForm branches={branches} />

      <ul className="dash-enter overflow-hidden border-2 border-brand-sand bg-surface">
        {accounts.map((account) => (
          <MemberRow
            key={account.id}
            account={account}
            isYou={account.id === currentAccountId}
          />
        ))}
      </ul>
    </div>
  );
}
