import Link from "next/link";

import { can } from "@/domain/tenancy/types";
import { requireSession } from "@/server/auth/guard";
import { getStore } from "@/server/store";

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

  const totalTables = perBranch.reduce((sum, entry) => sum + entry.tables.length, 0);
  const openTables = perBranch.reduce(
    (sum, entry) => sum + entry.tables.filter((table) => table.active).length,
    0,
  );
  const totalItems = perBranch.reduce((sum, entry) => sum + entry.items.length, 0);

  /**
   * Four tiles, four colours.
   *
   * The colour is not decoration: open tables are saffron because that is
   * the number worth glancing at, and a closed table is the one thing on
   * this page that costs money while nobody notices.
   */
  const summary = [
    {
      value: branches.length,
      label: branches.length === 1 ? "Branch" : "Branches",
      rule: "bg-brand-forest",
      tint: "bg-brand-forest/5",
    },
    {
      value: totalTables,
      label: "Tables",
      rule: "bg-brand-olive",
      tint: "bg-brand-olive/5",
    },
    {
      value: openTables,
      label: "Open for payment",
      rule: "bg-brand-saffron",
      tint: "bg-brand-saffron/10",
    },
    {
      value: totalItems,
      label: "Menu items",
      rule: "bg-brand-sage",
      tint: "bg-brand-sage/10",
    },
  ];

  const closedTables = totalTables - openTables;

  return (
    <div className="space-y-10">
      <header className="dash-enter">
        <h1 className="font-display text-3xl text-brand-forest">
          {greeting()},{" "}
          <span className="text-brand-saffron">{session.name.split(" ")[0]}</span>
        </h1>
        <p className="mt-2 text-base text-ink-muted">
          Here is {restaurant.name} as it stands right now.
        </p>
      </header>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((entry, index) => (
          <div
            key={entry.label}
            className={`dash-enter dash-lift overflow-hidden rounded-card border border-line ${entry.tint} p-6`}
            style={{ animationDelay: `${60 + index * 70}ms` }}
          >
            <span
              aria-hidden
              className={`dash-rule block h-1 w-10 rounded-full ${entry.rule}`}
              style={{ animationDelay: `${160 + index * 70}ms` }}
            />
            <dd className="mt-4 font-display text-4xl leading-none text-brand-forest">
              {entry.value}
            </dd>
            <dt className="mt-2 text-sm text-ink-muted">{entry.label}</dt>
          </div>
        ))}
      </dl>

      {closedTables > 0 ? (
        <p
          className="dash-enter rounded-card border border-brand-saffron/40 bg-brand-saffron/10 px-5 py-4 text-sm text-brand-forest"
          style={{ animationDelay: "340ms" }}
        >
          {closedTables} {closedTables === 1 ? "table is" : "tables are"} closed, so
          guests sitting there cannot pay from their phone.{" "}
          <Link href="/app/tables" className="underline underline-offset-4">
            Open them again
          </Link>
          .
        </p>
      ) : null}

      <section className="dash-enter" style={{ animationDelay: "380ms" }}>
        <h2 className="font-display text-xl text-brand-forest">Your branches</h2>

        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {perBranch.map(({ branch, tables, items }, index) => (
            <li
              key={branch.id}
              className="dash-enter dash-lift overflow-hidden rounded-card border border-line bg-surface"
              style={{ animationDelay: `${420 + index * 80}ms` }}
            >
              <span
                aria-hidden
                className="dash-rule block h-1 w-full bg-gradient-to-r from-brand-forest via-brand-olive to-brand-saffron"
                style={{ animationDelay: `${500 + index * 80}ms` }}
              />

              <div className="p-6">
                <h3 className="font-display text-lg text-brand-forest">{branch.name}</h3>
                <p className="mt-1 text-sm text-ink-subtle">
                  {branch.addressLine ? `${branch.addressLine}, ` : ""}
                  {branch.city}
                </p>

                <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-full bg-brand-olive/10 px-2.5 py-1 text-brand-olive">
                    {tables.length} {tables.length === 1 ? "table" : "tables"}
                  </span>
                  <span className="rounded-full bg-brand-sage/20 px-2.5 py-1 text-brand-forest">
                    {items.length} menu {items.length === 1 ? "item" : "items"}
                  </span>
                </p>

                {can(session.role, "manageTables") ? (
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      href={`/app/tables?branch=${branch.id}`}
                      className="text-sm font-medium text-brand-forest underline decoration-brand-saffron decoration-2 underline-offset-4 transition-colors hover:text-brand-olive"
                    >
                      Manage tables
                    </Link>
                    <Link
                      href={`/app/tables/print?branch=${branch.id}`}
                      className="text-sm font-medium text-brand-forest underline decoration-brand-saffron decoration-2 underline-offset-4 transition-colors hover:text-brand-olive"
                    >
                      Print codes
                    </Link>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        className="dash-enter rounded-card border border-dashed border-brand-sand bg-surface/60 p-6"
        style={{ animationDelay: "560ms" }}
      >
        <h2 className="font-display text-lg text-brand-forest">
          What this dashboard does not do yet
        </h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
          Live bills, the floor screen and payment reporting are not built. What works
          today is everything you control yourself: branches, tables, their QR codes,
          and your menu and prices. Nothing here is connected to a real payment
          provider.
        </p>
      </section>
    </div>
  );
}

function greeting(): string {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
