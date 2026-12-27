import type { Metadata } from "next";

import { BranchSwitcher } from "@/components/dashboard/BranchSwitcher";
import { MenuImageUpload } from "@/components/dashboard/MenuImageUpload";
import { MenuManager } from "@/components/dashboard/MenuManager";
import { getCurrencyConfig } from "@/domain/money";
import { requirePermission, resolveBranch } from "@/server/auth/guard";
import { getStore } from "@/server/store";

export const metadata: Metadata = { title: "Menu & prices" };

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  const context = await requirePermission("manageMenu");
  const { branch: requested } = await searchParams;
  const branch = resolveBranch(context, requested);

  const store = await getStore();
  const [categories, items] = await Promise.all([
    store.listCategories(context.restaurant.id, branch.id),
    store.listItems(context.restaurant.id, branch.id),
  ]);

  const currency = getCurrencyConfig(context.restaurant.currency);

  return (
    <div className="space-y-8">
      <header className="dash-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-brand-forest">Menu &amp; prices</h1>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            What guests see when they scan. Prices are per branch, so the terrace can
            charge differently from the room.
          </p>
        </div>

        <BranchSwitcher branches={context.branches} current={branch} />
      </header>

      <div className="dash-enter" style={{ animationDelay: "60ms" }}>
        <MenuImageUpload branch={branch} image={branch.menuImage} />
      </div>

      <MenuManager
        branch={branch}
        categories={categories}
        items={items}
        currency={currency.code}
        decimals={currency.exponent}
      />
    </div>
  );
}
