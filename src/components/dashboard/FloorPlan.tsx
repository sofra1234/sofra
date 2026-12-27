"use client";

import { useActionState, useState } from "react";

import { ActionMessage } from "@/components/dashboard/Form";
import { statusStyle, TableGlyph } from "@/components/dashboard/TableGlyph";
import {
  tableStatuses,
  type DiningTable,
  type TableStatus,
} from "@/domain/tenancy/types";
import { setTableStatus } from "@/server/actions/tables";
import { idle } from "@/server/actions/result";

export type FloorTable = {
  readonly table: DiningTable;
  /** The table's QR, rendered to SVG on the server. */
  readonly qr: string;
  readonly guestUrl: string;
};

/**
 * The floor.
 *
 * A plan of the room rather than a list, because the question a waiter
 * or an owner is asking — who is waiting, who owes money, where can I
 * seat four — is a question about space. A table in a list answers it
 * only after you have read the whole list.
 *
 * Tapping a table opens it. Nothing is draggable yet: real positions
 * mean storing coordinates per branch, which is worth doing once a
 * restaurant asks rather than before.
 */
export function FloorPlan({ tables }: { tables: readonly FloorTable[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [result, action] = useActionState(setTableStatus, idle);

  const selected = tables.find((entry) => entry.table.id === selectedId) ?? null;

  const counts = tableStatuses.map((status) => ({
    ...status,
    count: tables.filter(
      (entry) => entry.table.active && entry.table.status === status.value,
    ).length,
  }));

  return (
    <div className="space-y-6">
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        {counts.map((status) => (
          <li key={status.value} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden
              className={`h-4 w-4 border-2 border-brand-charcoal/20 ${statusStyle[status.value].dot}`}
            />
            <span className="font-semibold text-brand-forest">{status.label}</span>
            <span className="tabular-nums text-ink-muted">{status.count}</span>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
          {tables.map(({ table }) => {
            const active = table.id === selectedId;

            return (
              <li key={table.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(active ? null : table.id)}
                  aria-pressed={active}
                  className={`aspect-square w-full border-2 p-1 transition-colors ${
                    active
                      ? "border-brand-forest bg-brand-forest/5"
                      : "border-transparent hover:border-brand-sand"
                  }`}
                  title={`${table.label} — ${
                    table.active
                      ? (tableStatuses.find((s) => s.value === table.status)?.label ??
                        table.status)
                      : "Closed"
                  }`}
                >
                  <TableGlyph table={table} />
                </button>
              </li>
            );
          })}
        </ul>

        {selected ? (
          <aside className="h-fit border-2 border-brand-forest bg-surface p-5">
            <h2 className="font-display text-2xl text-brand-forest">
              {selected.table.label}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {selected.table.seats} {selected.table.seats === 1 ? "seat" : "seats"}
              {selected.table.active ? "" : " · closed"}
            </p>

            {selected.table.active ? (
              <>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-ink-subtle">
                  What is happening
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {tableStatuses.map((status) => (
                    <StatusButton
                      key={status.value}
                      action={action}
                      tableId={selected.table.id}
                      status={status.value}
                      label={status.label}
                      current={selected.table.status === status.value}
                    />
                  ))}
                </div>

                <div className="mt-3">
                  <ActionMessage result={result} />
                </div>
              </>
            ) : (
              <p className="mt-5 border-s-4 border-critical ps-3 text-sm text-critical">
                This table is closed, so no guest can pay from it. Reopen it on the
                Tables page.
              </p>
            )}

            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-ink-subtle">
              Its code
            </p>

            <div
              className="mx-auto mt-3 w-full max-w-[150px]"
              // qrcode built this SVG from a URL we constructed. No guest
              // input reaches it, and the output is only <svg> and <path>.
              dangerouslySetInnerHTML={{ __html: selected.qr }}
            />

            <p className="mt-3 break-all text-center text-xs text-ink-subtle" dir="ltr">
              {selected.guestUrl}
            </p>
          </aside>
        ) : (
          <aside className="h-fit border-2 border-dashed border-brand-sand p-5 text-sm text-ink-muted">
            Tap a table to change what is happening at it and to see its code.
          </aside>
        )}
      </div>
    </div>
  );
}

/**
 * One state, as its own tiny form.
 *
 * A form per button rather than a select plus Save: on the floor the
 * whole interaction should be one tap, and a dropdown is three.
 */
function StatusButton({
  action,
  tableId,
  status,
  label,
  current,
}: {
  action: (form: FormData) => void;
  tableId: string;
  status: TableStatus;
  label: string;
  current: boolean;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={tableId} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        aria-pressed={current}
        className={`min-h-tap w-full border-2 px-2 text-sm font-semibold transition-colors ${
          current
            ? "border-brand-forest bg-brand-forest text-brand-ivory"
            : "border-brand-sand text-brand-forest hover:border-brand-forest"
        }`}
      >
        {label}
      </button>
    </form>
  );
}
