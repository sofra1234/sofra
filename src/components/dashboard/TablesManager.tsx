"use client";

import { useActionState, useState } from "react";

import { ActionMessage, Field, SubmitButton } from "@/components/dashboard/Form";
import type { Branch, DiningTable } from "@/domain/tenancy/types";
import {
  createTable,
  deleteTable,
  rotateTableToken,
  setTableActive,
  updateTable,
} from "@/server/actions/tables";
import { idle } from "@/server/actions/result";

/**
 * Tables.
 *
 * Editing happens in place rather than behind a modal: a restaurant
 * renumbering its floor edits six tables in a row, and a dialog that has
 * to be opened and dismissed each time turns a two-minute job into a
 * ten-minute one.
 */

function AddTableForm({ branch }: { branch: Branch }) {
  const [result, action] = useActionState(createTable, idle);

  return (
    <form
      action={action}
      className="rounded-card border border-line bg-surface p-6"
    >
      <h2 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
        <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
        Add a table
      </h2>

      <input type="hidden" name="branchId" value={branch.id} />

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
        <Field
          label="Name or number"
          name="label"
          required
          placeholder="12, Terrace 3, Bar"
        />
        <Field label="Seats" name="seats" type="number" min={1} max={40} defaultValue={4} required />
        <SubmitButton className="sm:mb-0">Add table</SubmitButton>
      </div>

      <div className="mt-4">
        <ActionMessage result={result} />
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink-subtle">
        A new table gets its own code straight away. Print it from the codes page
        before the table is used.
      </p>
    </form>
  );
}

function TableRow({ table, guestUrl }: { table: DiningTable; guestUrl: string }) {
  const [editing, setEditing] = useState(false);
  const [saveResult, save] = useActionState(updateTable, idle);
  const [activeResult, toggleActive] = useActionState(setTableActive, idle);
  const [rotateResult, rotate] = useActionState(rotateTableToken, idle);
  const [deleteResult, remove] = useActionState(deleteTable, idle);

  const lastResult = [saveResult, activeResult, rotateResult, deleteResult].find(
    (result) => result.status !== "idle",
  );

  return (
    <li className="dash-row border-t border-line first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
        {editing ? (
          <form
            action={save}
            onSubmit={() => setEditing(false)}
            className="flex flex-1 flex-wrap items-end gap-3"
          >
            <input type="hidden" name="id" value={table.id} />
            <Field
              label="Name or number"
              name="label"
              defaultValue={table.label}
              required
              className="min-w-[10rem] flex-1"
            />
            <Field
              label="Seats"
              name="seats"
              type="number"
              min={1}
              max={40}
              defaultValue={table.seats}
              required
              className="w-24"
            />
            <SubmitButton>Save</SubmitButton>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-tap px-2 text-sm text-ink-muted underline underline-offset-4"
            >
              Cancel
            </button>
          </form>
        ) : (
          <>
            <div className="flex min-w-[8rem] flex-1 items-start gap-3">
              <span
                aria-hidden
                className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                  table.active ? "bg-brand-saffron" : "bg-brand-sand"
                }`}
              />
              <div>
              <p className="font-medium text-brand-forest">
                {table.label}
                {table.active ? null : (
                  <span className="ms-2 rounded-full bg-critical/10 px-2 py-0.5 text-xs font-normal text-critical">
                    Closed
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-ink-subtle">
                {table.seats} {table.seats === 1 ? "seat" : "seats"}
              </p>
              </div>
            </div>

            <code
              dir="ltr"
              className="max-w-full truncate rounded border border-brand-sand/60 bg-brand-limestone/70 px-2 py-1 text-xs text-ink-muted"
              title={guestUrl}
            >
              {guestUrl}
            </code>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="text-sm text-brand-forest underline underline-offset-4 hover:text-brand-olive"
              >
                Edit
              </button>

              <form action={toggleActive}>
                <input type="hidden" name="id" value={table.id} />
                <input type="hidden" name="active" value={String(!table.active)} />
                <SubmitButton variant="quiet">
                  {table.active ? "Close" : "Reopen"}
                </SubmitButton>
              </form>

              <form action={rotate}>
                <input type="hidden" name="id" value={table.id} />
                <SubmitButton
                  variant="quiet"
                  confirm={`Issue a new code for table ${table.label}? Every card already printed for it will stop working.`}
                >
                  New code
                </SubmitButton>
              </form>

              <form action={remove}>
                <input type="hidden" name="id" value={table.id} />
                <SubmitButton
                  variant="quiet"
                  confirm={`Remove table ${table.label}? This cannot be undone.`}
                  className="text-critical hover:text-critical"
                >
                  Remove
                </SubmitButton>
              </form>
            </div>
          </>
        )}
      </div>

      {lastResult ? (
        <div className="px-5 pb-3">
          <ActionMessage result={lastResult} />
        </div>
      ) : null}
    </li>
  );
}

export function TablesManager({
  branch,
  tables,
  baseUrl,
}: {
  branch: Branch;
  tables: readonly DiningTable[];
  baseUrl: string;
}) {
  return (
    <div className="space-y-6">
      <AddTableForm branch={branch} />

      {tables.length === 0 ? (
        <p className="rounded-card border border-dashed border-brand-sand bg-surface/60 p-8 text-center text-sm text-ink-muted">
          No tables in {branch.name} yet. Add the first one above.
        </p>
      ) : (
        <ul className="dash-enter overflow-hidden rounded-card border border-line bg-surface">
          {tables.map((table) => (
            <TableRow
              key={table.id}
              table={table}
              guestUrl={`${baseUrl}/t/${table.token}`}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
