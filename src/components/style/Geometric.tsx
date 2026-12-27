import { type OverviewData, totals } from "@/components/style/data";

/**
 * C — bold geometric.
 *
 * Flat colour to the edges, no gaps, no shadows, no radius. The grid
 * itself is the layout: each figure owns a panel, and the panel's colour
 * says how much it matters, so the screen can be read from across the
 * room. Hard rules everywhere instead of borders on floating boxes.
 *
 * The cost is honest: it is loud, and a screen somebody stares at for an
 * eight-hour shift is not the place for it. It suits the first ten
 * seconds, which is what a demo is.
 */
export function GeometricOverview({ data }: { data: OverviewData }) {
  const t = totals(data);

  const panels = [
    { label: "Branches", value: t.branches, bg: "bg-brand-forest", fg: "text-brand-ivory" },
    { label: "Tables", value: t.tables, bg: "bg-brand-olive", fg: "text-brand-ivory" },
    { label: "Open", value: t.open, bg: "bg-brand-saffron", fg: "text-brand-charcoal" },
    { label: "Dishes", value: t.items, bg: "bg-brand-sand", fg: "text-brand-charcoal" },
  ];

  return (
    <div className="min-h-[100dvh] bg-brand-ivory font-sans text-brand-charcoal">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-brand-charcoal px-6 py-4">
        <p className="font-display text-3xl leading-none tracking-tight text-brand-charcoal">
          sofra
        </p>

        <nav className="flex flex-wrap gap-0 text-[11px] font-bold uppercase tracking-[0.14em]">
          {["Overview", "Floor", "Tables", "Menu", "Team"].map((item, index) => (
            <span
              key={item}
              className={`border-[2px] border-brand-charcoal px-3 py-1.5 ${
                index > 0 ? "-ms-[2px]" : ""
              } ${index === 0 ? "bg-brand-charcoal text-brand-ivory" : ""}`}
            >
              {item}
            </span>
          ))}
        </nav>
      </header>

      <p className="border-b-[3px] border-brand-charcoal bg-brand-saffron px-6 py-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-charcoal">
        Trial — {data.trialDaysLeft} days left — nothing charged
      </p>

      <div className="grid grid-cols-2 border-b-[3px] border-brand-charcoal lg:grid-cols-4">
        {panels.map((panel, index) => (
          <div
            key={panel.label}
            className={`${panel.bg} ${panel.fg} border-brand-charcoal px-6 py-9 ${
              index < panels.length - 1 ? "border-e-[3px]" : ""
            } ${index < 2 ? "max-lg:border-b-[3px]" : ""}`}
          >
            <p className="font-display text-[clamp(3.5rem,9vw,6rem)] font-normal leading-[0.82] tracking-tight">
              {panel.value}
            </p>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em]">
              {panel.label}
            </p>
          </div>
        ))}
      </div>

      {t.closed > 0 ? (
        <p className="border-b-[3px] border-brand-charcoal bg-brand-charcoal px-6 py-3 text-sm font-bold uppercase tracking-[0.1em] text-brand-ivory">
          ↳ {t.closed} closed {t.closed === 1 ? "table" : "tables"} — no phone
          payment there
        </p>
      ) : null}

      <div className="grid lg:grid-cols-2">
        {data.perBranch.map(({ branch, tables, items }, index) => {
          const open = tables.filter((table) => table.active).length;

          return (
            <section
              key={branch.id}
              className={`border-brand-charcoal px-6 py-8 ${
                index === 0 ? "border-b-[3px] lg:border-b-0 lg:border-e-[3px]" : ""
              }`}
            >
              <h2 className="font-display text-4xl leading-none tracking-tight text-brand-forest">
                {branch.name}
              </h2>
              <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-subtle">
                {branch.city}
              </p>

              <div className="mt-7 flex">
                <span className="border-[2px] border-brand-charcoal px-4 py-2 text-sm font-bold">
                  {open}/{tables.length} OPEN
                </span>
                <span className="-ms-[2px] border-[2px] border-brand-charcoal px-4 py-2 text-sm font-bold">
                  {items.length} DISHES
                </span>
              </div>

              <div className="mt-7 flex flex-wrap">
                {tables.slice(0, 18).map((table) => (
                  <span
                    key={table.id}
                    className={`-ms-[2px] -mt-[2px] flex h-11 min-w-11 items-center justify-center border-[2px] border-brand-charcoal px-2 text-xs font-bold tabular-nums ${
                      table.active ? "bg-brand-saffron" : "bg-brand-limestone text-ink-subtle"
                    }`}
                  >
                    {table.label}
                  </span>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
