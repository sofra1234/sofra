import type { Metadata } from "next";

import { TeamManager } from "@/components/dashboard/TeamManager";
import { requirePermission } from "@/server/auth/guard";
import { getStore } from "@/server/store";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const context = await requirePermission("manageStaff");
  const store = await getStore();

  const [accounts, branches] = await Promise.all([
    store.listStaff(context.restaurant.id),
    store.listBranches(context.restaurant.id),
  ]);

  return (
    <div className="space-y-8">
      <header className="dash-enter">
        <h1 className="font-display text-3xl text-brand-forest">Team</h1>
        <p className="mt-2 max-w-prose text-base text-ink-muted">
          Who can sign in, and what each of them can change.
        </p>
      </header>

      <TeamManager
        accounts={accounts}
        branches={branches}
        currentAccountId={context.session.accountId}
      />
    </div>
  );
}
