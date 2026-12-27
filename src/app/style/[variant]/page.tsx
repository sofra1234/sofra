import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

import { EditorialOverview } from "@/components/style/Editorial";
import { GeometricOverview } from "@/components/style/Geometric";
import { PosOverview } from "@/components/style/Pos";
import type { OverviewData } from "@/components/style/data";
import { getServerEnv } from "@/config/env";
import { getStore } from "@/server/store";

export const metadata: Metadata = {
  title: "Style preview",
  robots: { index: false, follow: false },
};

const variants = {
  pos: { label: "A · POS tool", render: PosOverview },
  editorial: { label: "B · Editorial", render: EditorialOverview },
  geometric: { label: "C · Geometric", render: GeometricOverview },
} as const;

type Variant = keyof typeof variants;

export function generateStaticParams() {
  return Object.keys(variants).map((variant) => ({ variant }));
}

/**
 * Three takes on the same screen, so the choice is made by looking rather
 * than by reading adjectives. Temporary: the one that wins replaces the
 * real Overview and this whole folder goes.
 *
 * No sign-in, because there is nothing here to protect — it renders the
 * seeded demo restaurant and refuses to exist on any other driver.
 */
export default async function StylePreviewPage({
  params,
}: {
  params: Promise<{ variant: string }>;
}) {
  if (getServerEnv().DATABASE_DRIVER !== "memory") notFound();

  const { variant } = await params;
  if (!(variant in variants)) notFound();

  const chosen = variants[variant as Variant];
  const data = await loadDemoOverview();
  if (!data) notFound();

  return (
    <>
      <nav className="flex flex-wrap items-center gap-1 border-b-2 border-brand-charcoal bg-brand-charcoal px-4 py-2 text-xs text-brand-ivory">
        <span className="me-3 font-medium uppercase tracking-[0.18em] text-brand-sage">
          Pick a direction
        </span>
        {Object.entries(variants).map(([key, entry]) => (
          <Link
            key={key}
            href={`/style/${key}`}
            className={`px-3 py-1.5 font-medium transition-colors ${
              key === variant
                ? "bg-brand-saffron text-brand-charcoal"
                : "text-brand-sage hover:text-brand-ivory"
            }`}
          >
            {entry.label}
          </Link>
        ))}
      </nav>

      <chosen.render data={data} />
    </>
  );
}

async function loadDemoOverview(): Promise<OverviewData | null> {
  const store = await getStore();
  const restaurant = await store.getRestaurantBySlug("zaytoun");
  if (!restaurant) return null;

  const branches = await store.listBranches(restaurant.id);

  const perBranch = await Promise.all(
    branches.map(async (branch) => ({
      branch,
      tables: await store.listTables(restaurant.id, branch.id),
      items: await store.listItems(restaurant.id, branch.id),
    })),
  );

  return {
    restaurantName: restaurant.name,
    staffName: "Demo Owner",
    trialDaysLeft: 30,
    perBranch,
  };
}
