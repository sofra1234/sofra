import { type OverviewData, totals } from "@/components/style/data";

/**
 * A — the POS tool.
 *
 * Built for a person standing up during service, not for a visitor. Dark,
 * because the screen sits in a dim corner by the pass and a white page at
 * that brightness is a lamp. Sidebar rather than a top bar, so the nav
 * does not eat vertical space on a short till screen. Numbers are
 * monospaced and right-aligned: a column of figures you can compare by
 * eye without reading each one. Nothing is rounded, nothing floats, and
 * no information lives inside a card — rows are denser and scan faster.
 */
export function PosOverview({ data }: { data: OverviewData }) {
  const t = totals(data);

  const stats = [
    { label: "Branches", value: t.branches, tone: "text-brand-ivory" },
    { label: "Tables", value: t.tables, tone: "text-brand-ivory" },
    { label: "Open", value: t.open, tone: "text-emerald-400" },
    { label: "Closed", value: t.closed, tone: t.closed > 0 ? "text-amber-400" : "text-brand-sage" },
    { label: "Menu items", value: t.items, tone: "text-brand-ivory" },
  ];

  const nav = ["Overview", "Floor", "Tables", "Menu", "Team", "Settings"];

  return (
    <div className="flex min-h-[100dvh] bg-[#14181A] font-sans text-brand-ivory">
      <aside className="hidden w-52 shrink-0 flex-col border-e border-white/10 bg-[#0E1113] sm:flex">
        <div className="border-b border-white/10 px-4 py-4">
          <p className="font-display text-lg leading-none">sofra</p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-brand-sage">
            {data.restaurantName}
          </p>
        </div>

        <nav className="flex-1 py-2">
          {nav.map((item, index) => (
            <span
              key={item}
              className={`flex items-center justify-between px-4 py-2 text-sm ${
                index === 0
                  ? "border-s-2 border-brand-saffron bg-white/5 font-medium text-brand-ivory"
                  : "border-s-2 border-transparent text-brand-sage"
              }`}
            >
              {item}
              <kbd className="font-mono text-[10px] text-white/25">{index + 1}</kbd>
            </span>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-3 text-[11px] text-brand-sage">
          <p className="text-brand-ivory">{data.staffName}</p>
          <p className="text-amber-400">Trial · {data.trialDaysLeft}d</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between border-b border-white/10 px-5 py-3">
          <h1 className="text-sm font-semibold uppercase tracking-[0.14em]">Overview</h1>
          <p className="font-mono text-xs text-brand-sage">
            {data.restaurantName} · all branches
          </p>
        </div>

        <div className="grid grid-cols-2 border-b border-white/10 sm:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label} className="border-e border-white/10 px-5 py-4 last:border-e-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-brand-sage">
                {stat.label}
              </p>
              <p className={`mt-1.5 font-mono text-3xl leading-none tabular-nums ${stat.tone}`}>
                {String(stat.value).padStart(2, "0")}
              </p>
            </div>
          ))}
        </div>

        {t.closed > 0 ? (
          <p className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-5 py-2.5 text-xs text-amber-200">
            <span aria-hidden className="h-1.5 w-1.5 bg-amber-400" />
            {t.closed} closed {t.closed === 1 ? "table" : "tables"} — guests seated
            there cannot pay from their phone.
          </p>
        ) : null}

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.16em] text-brand-sage">
              <th className="px-5 py-2 text-start font-medium">Branch</th>
              <th className="px-5 py-2 text-start font-medium">City</th>
              <th className="px-5 py-2 text-end font-medium">Tables</th>
              <th className="px-5 py-2 text-end font-medium">Open</th>
              <th className="px-5 py-2 text-end font-medium">Items</th>
              <th className="px-5 py-2 text-end font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.perBranch.map(({ branch, tables, items }) => {
              const open = tables.filter((table) => table.active).length;

              return (
                <tr key={branch.id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="px-5 py-2.5 font-medium">{branch.name}</td>
                  <td className="px-5 py-2.5 text-brand-sage">{branch.city}</td>
                  <td className="px-5 py-2.5 text-end font-mono tabular-nums">
                    {tables.length}
                  </td>
                  <td className="px-5 py-2.5 text-end font-mono tabular-nums text-emerald-400">
                    {open}
                  </td>
                  <td className="px-5 py-2.5 text-end font-mono tabular-nums">
                    {items.length}
                  </td>
                  <td className="px-5 py-2.5 text-end">
                    <span className="border border-white/15 px-2 py-1 text-xs text-brand-sage">
                      Open
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.16em] text-brand-sage">
            Tables · {data.perBranch[0]?.branch.name}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1">
            {data.perBranch[0]?.tables.slice(0, 22).map((table) => (
              <span
                key={table.id}
                className={`flex h-10 min-w-10 items-center justify-center px-2 font-mono text-xs tabular-nums ${
                  table.active
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30"
                    : "bg-white/5 text-white/30 ring-1 ring-inset ring-white/10"
                }`}
              >
                {table.label}
              </span>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
