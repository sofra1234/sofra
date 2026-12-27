"use client";

import { useRef, useState, useTransition } from "react";

import { ActionMessage } from "@/components/dashboard/Form";
import { statusStyle, TableGlyph } from "@/components/dashboard/TableGlyph";
import {
  tableStatuses,
  type DiningTable,
  type TableStatus,
} from "@/domain/tenancy/types";
import { setTablePosition, setTableStatus } from "@/server/actions/tables";
import { idle, type ActionResult } from "@/server/actions/result";

export type FloorTable = {
  readonly table: DiningTable;
  /** The table's QR, rendered to SVG on the server. */
  readonly qr: string;
  readonly guestUrl: string;
};

/** Keeps a dragged table whole and on the plan. */
const EDGE = 7;

/**
 * The floor.
 *
 * A plan of the room rather than a list, because the questions being
 * asked of it — who is waiting, who owes money, where can I seat four —
 * are questions about space. A list answers them only after you have
 * read the whole list.
 *
 * A restaurant can drag its tables to match the real room. Positions
 * are percentages, so the arrangement a manager makes on a laptop still
 * reads correctly on the phone in a waiter's apron. Tables nobody has
 * placed fall into a tidy grid rather than piling up in a corner.
 */
export function FloorPlan({
  tables,
  canArrange,
}: {
  tables: readonly FloorTable[];
  canArrange: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [arranging, setArranging] = useState(false);
  const [result, setResult] = useState<ActionResult>(idle);
  const [draft, setDraft] = useState<Record<string, { x: number; y: number }>>({});
  const [, startTransition] = useTransition();

  const canvas = useRef<HTMLDivElement>(null);
  const dragging = useRef<string | null>(null);

  const selected = tables.find((entry) => entry.table.id === selectedId) ?? null;

  const counts = tableStatuses.map((status) => ({
    ...status,
    count: tables.filter(
      (entry) => entry.table.active && entry.table.status === status.value,
    ).length,
  }));

  function run(form: FormData, action: typeof setTableStatus) {
    startTransition(async () => {
      setResult(await action(idle, form));
    });
  }

  function positionOf(entry: FloorTable, index: number) {
    const live = draft[entry.table.id];
    if (live) return live;

    const { positionX, positionY } = entry.table;
    if (positionX !== null && positionY !== null) {
      return { x: positionX, y: positionY };
    }

    return defaultSlot(index, tables.length);
  }

  function pointToPercent(event: { clientX: number; clientY: number }) {
    const box = canvas.current?.getBoundingClientRect();
    if (!box) return null;

    return {
      x: clamp(((event.clientX - box.left) / box.width) * 100),
      y: clamp(((event.clientY - box.top) / box.height) * 100),
    };
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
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

        {canArrange ? (
          <button
            type="button"
            onClick={() => {
              setArranging(!arranging);
              setResult(idle);
            }}
            aria-pressed={arranging}
            className={`min-h-tap border-2 px-4 text-sm font-semibold transition-colors ${
              arranging
                ? "border-brand-forest bg-brand-forest text-brand-ivory"
                : "border-brand-sand text-brand-forest hover:border-brand-forest"
            }`}
          >
            {arranging ? "Done arranging" : "Arrange the room"}
          </button>
        ) : null}
      </div>

      {arranging ? (
        <p className="border-s-4 border-brand-saffron bg-brand-saffron/15 px-5 py-3 text-sm text-brand-charcoal">
          Drag each table to where it really stands. Every change saves as you drop
          it.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div
          ref={canvas}
          className={`relative aspect-[16/11] w-full border-2 ${
            arranging
              ? "border-brand-forest bg-[linear-gradient(rgb(var(--brand-sand)/0.5)_1px,transparent_1px),linear-gradient(90deg,rgb(var(--brand-sand)/0.5)_1px,transparent_1px)] [background-size:5%_7.2%]"
              : "border-brand-sand bg-surface/40"
          }`}
        >
          {tables.map((entry, index) => {
            const { table } = entry;
            const spot = positionOf(entry, index);
            const active = table.id === selectedId;

            return (
              <div
                key={table.id}
                className="absolute w-[14%] min-w-16 max-w-32"
                style={{
                  left: `${spot.x}%`,
                  top: `${spot.y}%`,
                  transform: "translate(-50%, -50%)",
                  zIndex: dragging.current === table.id ? 20 : active ? 10 : 1,
                }}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (!arranging) setSelectedId(active ? null : table.id);
                  }}
                  onPointerDown={(event) => {
                    if (!arranging) return;
                    dragging.current = table.id;
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    if (dragging.current !== table.id) return;
                    const point = pointToPercent(event);
                    if (point) setDraft((d) => ({ ...d, [table.id]: point }));
                  }}
                  onPointerUp={(event) => {
                    if (dragging.current !== table.id) return;
                    dragging.current = null;

                    const point = pointToPercent(event);
                    if (!point) return;

                    setDraft((d) => ({ ...d, [table.id]: point }));

                    const form = new FormData();
                    form.set("id", table.id);
                    form.set("x", String(point.x));
                    form.set("y", String(point.y));
                    run(form, setTablePosition);
                  }}
                  className={`aspect-square w-full border-2 p-0.5 transition-colors ${
                    arranging
                      ? "cursor-grab touch-none border-dashed border-brand-forest/40 active:cursor-grabbing"
                      : active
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
              </div>
            );
          })}
        </div>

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
                      onPick={(value) => {
                        const form = new FormData();
                        form.set("id", selected.table.id);
                        form.set("status", value);
                        run(form, setTableStatus);
                      }}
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
            {arranging
              ? "Drag the tables into the shape of your room. Press Done arranging when it looks right."
              : "Tap a table to change what is happening at it and to see its code."}
          </aside>
        )}
      </div>
    </div>
  );
}

/**
 * One state, one tap.
 *
 * A dropdown plus a Save button is three interactions for something a
 * waiter does fifty times a service.
 */
function StatusButton({
  onPick,
  status,
  label,
  current,
}: {
  onPick: (status: TableStatus) => void;
  status: TableStatus;
  label: string;
  current: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(status)}
      aria-pressed={current}
      className={`min-h-tap w-full border-2 px-2 text-sm font-semibold transition-colors ${
        current
          ? "border-brand-forest bg-brand-forest text-brand-ivory"
          : "border-brand-sand text-brand-forest hover:border-brand-forest"
      }`}
    >
      {label}
    </button>
  );
}

function clamp(value: number): number {
  return Math.min(100 - EDGE, Math.max(EDGE, value));
}

/**
 * Where a table nobody has placed should sit.
 *
 * A grid roughly matching the plan's shape, so an unarranged room still
 * reads as a room and every table is reachable before anyone drags
 * anything.
 */
function defaultSlot(index: number, total: number): { x: number; y: number } {
  const columns = Math.max(1, Math.ceil(Math.sqrt(Math.max(total, 1) * 1.6)));
  const rows = Math.max(1, Math.ceil(total / columns));
  const column = index % columns;
  const row = Math.floor(index / columns);

  return {
    x: EDGE + ((column + 0.5) / columns) * (100 - EDGE * 2),
    y: EDGE + ((row + 0.5) / rows) * (100 - EDGE * 2),
  };
}
