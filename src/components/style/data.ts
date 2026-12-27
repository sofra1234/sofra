import type { Branch, DiningTable, MenuItem } from "@/domain/tenancy/types";

/** What every style variant is handed, so they differ only in how it looks. */
export type OverviewData = {
  readonly restaurantName: string;
  readonly staffName: string;
  readonly trialDaysLeft: number;
  readonly perBranch: readonly {
    readonly branch: Branch;
    readonly tables: readonly DiningTable[];
    readonly items: readonly MenuItem[];
  }[];
};

export function totals(data: OverviewData) {
  const tables = data.perBranch.reduce((sum, e) => sum + e.tables.length, 0);
  const open = data.perBranch.reduce(
    (sum, e) => sum + e.tables.filter((t) => t.active).length,
    0,
  );

  return {
    branches: data.perBranch.length,
    tables,
    open,
    closed: tables - open,
    items: data.perBranch.reduce((sum, e) => sum + e.items.length, 0),
  };
}
