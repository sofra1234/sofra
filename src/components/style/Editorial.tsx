import { type OverviewData, totals } from "@/components/style/data";

/**
 * B — editorial.
 *
 * The name means a laid table, so the page is set like one: a wide left
 * column with the thing worth reading, a narrow right rail with the
 * figures, and air between them. No cards anywhere — a hairline rule
 * does the same work without drawing a box around every thought.
 *
 * The contrast is in the type, not the colour: one very large serif
 * against very small letter-spaced capitals. That is a magazine's trick
 * and it survives being printed, which a tinted card does not.
 */
export function EditorialOverview({ data }: { data: OverviewData }) {
  const t = totals(data);

  const figures = [
    { label: "Branches", value: t.branches },
    { label: "Tables", value: t.tables },
    { label: "Open for payment", value: t.open },
    { label: "Menu items", value: t.items },
  ];

  return (
    <div className="min-h-[100dvh] bg-brand-ivory text-brand-charcoal">
      <header className="mx-auto flex max-w-content items-baseline justify-between px-8 pb-6 pt-7">
        <p className="font-display text-2xl leading-none text-brand-forest">sofra</p>

        <nav className="hidden gap-7 text-[11px] uppercase tracking-[0.2em] text-ink-subtle md:flex">
          <span className="border-b border-brand-saffron pb-0.5 text-brand-forest">
            Overview
          </span>
          <span>Floor</span>
          <span>Tables</span>
          <span>Menu</span>
          <span>Team</span>
        </nav>

        <p className="text-[11px] uppercase tracking-[0.2em] text-ink-subtle">
          {data.staffName}
        </p>
      </header>

      <div className="border-y border-brand-sand">
        <p className="mx-auto max-w-content px-8 py-2 text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          Free trial · {data.trialDaysLeft} days left · nothing is charged
        </p>
      </div>

      <main className="mx-auto max-w-content px-8">
        <div className="grid gap-14 pt-14 lg:grid-cols-[1fr_17rem]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-brand-saffron">
              {data.restaurantName} — today
            </p>

            <h1 className="mt-5 max-w-[14ch] font-display text-[clamp(2.75rem,6vw,4.5rem)] font-normal leading-[0.95] text-brand-forest">
              {t.open} tables can take a payment right now.
            </h1>

            {t.closed > 0 ? (
              <p className="mt-7 max-w-prose border-s-2 border-brand-saffron ps-5 text-lg leading-relaxed text-ink-muted">
                {t.closed} {t.closed === 1 ? "is" : "are"} closed. A guest sitting at
                one of those cannot scan and pay, and nobody will tell you — they
                will simply wait for the card machine.
              </p>
            ) : null}

            <div className="mt-14 space-y-0 border-t border-brand-sand">
              {data.perBranch.map(({ branch, tables, items }) => {
                const open = tables.filter((table) => table.active).length;

                return (
                  <article
                    key={branch.id}
                    className="grid gap-5 border-b border-brand-sand py-8 sm:grid-cols-[1fr_auto] sm:items-end"
                  >
                    <div>
                      <h2 className="font-display text-3xl leading-tight text-brand-forest">
                        {branch.name}
                      </h2>
                      <p className="mt-1.5 text-[11px] uppercase tracking-[0.2em] text-ink-subtle">
                        {branch.addressLine ? `${branch.addressLine} · ` : ""}
                        {branch.city}
                      </p>

                      <p className="mt-5 flex gap-6 text-sm text-ink-muted">
                        <span>
                          <strong className="font-display text-xl text-brand-forest">
                            {open}
                          </strong>{" "}
                          of {tables.length} open
                        </span>
                        <span>
                          <strong className="font-display text-xl text-brand-forest">
                            {items.length}
                          </strong>{" "}
                          dishes
                        </span>
                      </p>
                    </div>

                    <p className="flex gap-5 text-sm">
                      <span className="border-b border-brand-saffron pb-0.5 text-brand-forest">
                        Tables
                      </span>
                      <span className="border-b border-brand-saffron pb-0.5 text-brand-forest">
                        Print codes
                      </span>
                    </p>
                  </article>
                );
              })}
            </div>
          </div>

          <aside className="lg:border-s lg:border-brand-sand lg:ps-10">
            <p className="text-[11px] uppercase tracking-[0.24em] text-ink-subtle">
              At a glance
            </p>

            <dl className="mt-7 space-y-7">
              {figures.map((figure) => (
                <div key={figure.label}>
                  <dd className="font-display text-5xl leading-none text-brand-forest">
                    {figure.value}
                  </dd>
                  <dt className="mt-1.5 text-[11px] uppercase tracking-[0.18em] text-ink-subtle">
                    {figure.label}
                  </dt>
                </div>
              ))}
            </dl>
          </aside>
        </div>

        <p className="max-w-prose border-t border-brand-sand py-10 text-sm leading-relaxed text-ink-subtle">
          Live bills, the floor screen and payment reporting are not built yet. What
          works today is everything you control: branches, tables, their codes, and
          your menu and prices.
        </p>
      </main>
    </div>
  );
}
