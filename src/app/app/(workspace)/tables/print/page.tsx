import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";

import { publicEnv } from "@/config/env";
import { requirePermission, resolveBranch } from "@/server/auth/guard";
import { getStore } from "@/server/store";

export const metadata: Metadata = { title: "Print table cards" };

/**
 * Printable table cards.
 *
 * A plain page with a print stylesheet rather than a generated PDF: it
 * needs no dependency, it previews in the browser, and a restaurant can
 * print the three cards it actually needs instead of a whole set.
 *
 * Error correction is set to Q — a card on a dining table gets food on it,
 * and a code that fails when a quarter of it is obscured is a code that
 * fails in a restaurant.
 */
export default async function PrintCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  const context = await requirePermission("manageTables");
  const { branch: requested } = await searchParams;
  const branch = resolveBranch(context, requested);

  const store = await getStore();
  const tables = await store.listTables(context.restaurant.id, branch.id);

  const cards = await Promise.all(
    tables
      .filter((table) => table.active)
      .map(async (table) => ({
        table,
        svg: await QRCode.toString(
          `${publicEnv.NEXT_PUBLIC_BASE_URL}/t/${table.token}`,
          {
            type: "svg",
            errorCorrectionLevel: "Q",
            margin: 0,
            color: { dark: "#173D32", light: "#FAF8F2" },
          },
        ),
      })),
  );

  return (
    <div className="space-y-8">
      <header className="dash-enter flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-display text-3xl text-brand-forest">
            Table cards — {branch.name}
          </h1>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            {cards.length} {cards.length === 1 ? "card" : "cards"}. Print this page on
            card stock and cut along the lines. Closed tables are left out.
          </p>
        </div>

        <Link
          href={`/app/tables?branch=${branch.id}`}
          className="text-sm text-brand-forest underline underline-offset-4 hover:text-brand-olive"
        >
          ← Back to tables
        </Link>
      </header>

      {cards.length === 0 ? (
        <p className="rounded-card border border-dashed border-brand-sand bg-surface/60 p-8 text-center text-sm text-ink-muted print:hidden">
          No open tables in {branch.name}.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 print:grid-cols-3 print:gap-0">
          {cards.map(({ table, svg }) => (
            <li
              key={table.id}
              className="flex break-inside-avoid flex-col items-center rounded-card border border-dashed border-brand-sand bg-surface p-5 text-center print:rounded-none"
            >
              <p className="font-display text-lg text-brand-forest">
                {context.restaurant.name}
              </p>
              <p className="mt-0.5 text-xs uppercase tracking-wider text-ink-subtle">
                Table {table.label}
              </p>

              <div
                className="mt-4 w-full max-w-[160px]"
                // qrcode generates the SVG itself from a URL we built. No
                // user input reaches it unescaped, and the output contains
                // only <svg>, <rect> and <path>.
                dangerouslySetInnerHTML={{ __html: svg }}
              />

              <p className="mt-4 text-sm font-medium text-brand-forest">
                Scan to see your bill
              </p>
              <p className="mt-0.5 text-xs text-ink-subtle" dir="rtl" lang="ar">
                امسح لرؤية فاتورتك
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
