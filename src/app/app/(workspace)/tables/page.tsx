import type { Metadata } from "next";
import Link from "next/link";

import { BranchSwitcher } from "@/components/dashboard/BranchSwitcher";
import { TablesManager } from "@/components/dashboard/TablesManager";
import { publicEnv } from "@/config/env";
import { requirePermission, resolveBranch } from "@/server/auth/guard";
import { getStore } from "@/server/store";

export const metadata: Metadata = { title: "Tables & codes" };

export default async function TablesPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  const context = await requirePermission("manageTables");
  const { branch: requested } = await searchParams;
  const branch = resolveBranch(context, requested);

  const store = await getStore();
  const tables = await store.listTables(context.restaurant.id, branch.id);

  return (
    <div className="space-y-8">
      <header className="dash-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-brand-forest">Tables &amp; codes</h1>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            Each table has its own code. Add, rename and close tables here, and issue a
            new code whenever a card is lost or worn out.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <BranchSwitcher branches={context.branches} current={branch} />
          <Link
            href={`/app/tables/print?branch=${branch.id}`}
            className="inline-flex min-h-tap items-center rounded-button border border-line bg-surface px-4 py-2.5 text-sm font-medium text-brand-forest transition-colors hover:bg-brand-limestone"
          >
            Print the cards
          </Link>
        </div>
      </header>

      <TablesManager
        branch={branch}
        tables={tables}
        baseUrl={publicEnv.NEXT_PUBLIC_BASE_URL}
      />
    </div>
  );
}
