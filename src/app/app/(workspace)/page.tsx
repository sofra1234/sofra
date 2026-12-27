import Link from "next/link";

import { can } from "@/domain/tenancy/types";
import { requireSession } from "@/server/auth/guard";
import { getStore } from "@/server/store";

/**
 * The Overview.
 *
 * One sentence, then four places to go. An owner opens this to answer a
 * single question — is anything wrong right now — so that answer is the
 * largest thing on the page and everything else is a door.
 *
 * Each door is a square with a hard border and an arrow, because the
 * commonest complaint about a dashboard is not knowing what can be
 * clicked. A tinted panel with a number in it is not a button, however
 * much it looks like one.
 */
export default async function OverviewPage() {
  const { session, restaurant, branches } = await requireSession();
  const store = await getStore();

  const perBranch = await Promise.all(
    branches.map(async (branch) => ({
      branch,
      tables: await store.listTables(restaurant.id, branch.id),
      items: await store.listItems(restaurant.id, branch.id),
    })),
  );

  const staff = can(session.role, "manageStaff")
    ? await store.listStaff(restaurant.id)
    : null;

  const totalTables = perBranch.reduce((sum, entry) => sum + entry.tables.length, 0);
  const openTables = perBranch.reduce(
    (sum, entry) => sum + entry.tables.filter((table) => table.active).length,
    0,
  );
  const totalItems = perBranch.reduce((sum, entry) => sum + entry.items.length, 0);
  const closedTables = totalTables - openTables;
  const firstBranch = perBranch[0]?.branch;

  // Seated but not yet paid: the tables a waiter still owes something to.
  const needingAttention = perBranch.reduce(
    (sum, entry) =>
      sum +
      entry.tables.filter(
        (table) =>
          table.active && (table.status === "seated" || table.status === "ordered"),
      ).length,
    0,
  );

  const doors = [
    {
      value: needingAttention,
      label: "In service",
      caption: "See the floor",
      href: "/app/floor",
      show: can(session.role, "viewFloor"),
    },
    {
      value: totalTables,
      label: totalTables === 1 ? "Table" : "Tables",
      caption: "Add, close, print codes",
      href: "/app/tables",
      show: can(session.role, "manageTables"),
    },
    {
      value: totalItems,
      label: totalItems === 1 ? "Dish" : "Dishes",
      caption: "Names and prices",
      href: "/app/menu",
      show: can(session.role, "manageMenu"),
    },
    {
      value: staff?.length ?? 0,
      label: staff?.length === 1 ? "Person" : "People",
      caption: "Who can sign in",
      href: "/app/team",
      show: staff !== null,
    },
    {
      value: branches.length,
      label: branches.length === 1 ? "Branch" : "Branches",
      caption: "Name, city, currency",
      href: "/app/settings",
      show: can(session.role, "manageSettings"),
    },
  ].filter((door) => door.show);

  return (
    <div className="max-w-6xl space-y-10">
      <header className="dash-enter">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-saffron">
          {restaurant.name} — right now
        </p>

        <h1 className="mt-4 max-w-[16ch] font-display text-[clamp(2.25rem,5vw,3.5rem)] font-normal leading-[1.02] text-brand-forest">
          {openTables === 0
            ? "No table can take a payment."
            : `${openTables} ${openTables === 1 ? "table" : "tables"} can take a payment right now.`}
        </h1>
      </header>

      {closedTables > 0 ? (
        <p
          className="dash-enter flex flex-wrap items-center gap-x-2 gap-y-1 border-s-4 border-brand-saffron bg-brand-saffron/15 px-5 py-4 text-base text-brand-charcoal"
          style={{ animationDelay: "80ms" }}
        >
          <span>
            <strong className="font-semibold">{closedTables}</strong>{" "}
            {closedTables === 1 ? "table is" : "tables are"} closed. Guests sitting
            there cannot pay from their phone.
          </span>
          <Link
            href="/app/tables"
            className="font-semibold text-brand-forest underline decoration-2 underline-offset-4"
          >
            Open them
          </Link>
        </p>
      ) : null}

      <section>
        <h2 className="sr-only">Where to go</h2>

        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {doors.map((door, index) => (
            <li key={door.href}>
              <Link
                href={door.href}
                className="dash-enter dash-lift group flex h-full min-h-44 flex-col justify-between border-2 border-brand-forest bg-surface p-5 transition-colors hover:bg-brand-forest"
                style={{ animationDelay: `${120 + index * 70}ms` }}
              >
                <span className="font-display text-5xl leading-none tabular-nums text-brand-forest transition-colors group-hover:text-brand-ivory">
                  {door.value}
                </span>

                <span>
                  <span className="block text-lg font-semibold text-brand-forest transition-colors group-hover:text-brand-ivory">
                    {door.label}
                  </span>
                  <span className="mt-1 flex items-center justify-between gap-2 text-sm text-ink-muted transition-colors group-hover:text-brand-sage">
                    {door.caption}
                    <span aria-hidden className="text-brand-saffron">
                      →
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {can(session.role, "manageTables") && firstBranch ? (
        <section className="dash-enter" style={{ animationDelay: "420ms" }}>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">
            Print the table cards
          </h2>

          <ul className="mt-4 divide-y-2 divide-brand-sand border-y-2 border-brand-sand">
            {perBranch.map(({ branch, tables }) => {
              const open = tables.filter((table) => table.active).length;

              return (
                <li
                  key={branch.id}
                  className="dash-row flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <span>
                    <span className="block text-lg font-semibold text-brand-forest">
                      {branch.name}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {branch.city} ·{" "}
                      <span className="tabular-nums">
                        {open} of {tables.length}
                      </span>{" "}
                      open
                    </span>
                  </span>

                  <Link
                    href={`/app/tables/print?branch=${branch.id}`}
                    className="flex min-h-tap items-center border-2 border-brand-forest px-5 text-sm font-semibold text-brand-forest transition-colors hover:bg-brand-forest hover:text-brand-ivory"
                  >
                    Print cards
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p
        className="dash-enter max-w-prose border-s-4 border-brand-sand ps-5 text-sm leading-relaxed text-ink-subtle"
        style={{ animationDelay: "500ms" }}
      >
        Live bills and payment reporting are not built yet, so the floor is set by
        hand and nothing is connected to a real payment provider. What works today
        is everything you control: the floor, branches, tables, their codes, and
        your menu and prices.
      </p>
    </div>
  );
}
