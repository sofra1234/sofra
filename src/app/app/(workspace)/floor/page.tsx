import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";

import { BranchSwitcher } from "@/components/dashboard/BranchSwitcher";
import { FloorPlan, type FloorTable } from "@/components/dashboard/FloorPlan";
import { publicEnv } from "@/config/env";
import { can } from "@/domain/tenancy/types";
import { requirePermission, resolveBranch } from "@/server/auth/guard";
import { getStore } from "@/server/store";

export const metadata: Metadata = { title: "Floor" };

/**
 * The floor plan.
 *
 * Open to every role, including staff, because this is the screen a
 * waiter actually works from — the narrower pages behind it stay
 * owner- and manager-only.
 */
export default async function FloorPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  const context = await requirePermission("viewFloor");
  const { branch: requested } = await searchParams;
  const branch = resolveBranch(context, requested);

  const store = await getStore();
  const tables = await store.listTables(context.restaurant.id, branch.id);
  const baseUrl = publicEnv.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");

  const floor: FloorTable[] = await Promise.all(
    tables.map(async (table) => {
      const guestUrl = `${baseUrl}/t/${table.token}`;

      return {
        table,
        guestUrl,
        qr: await QRCode.toString(guestUrl, {
          type: "svg",
          margin: 0,
          errorCorrectionLevel: "Q",
          color: { dark: "#173D32", light: "#0000" },
        }),
      };
    }),
  );

  return (
    <div className="space-y-8">
      <header className="dash-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-brand-forest">Floor</h1>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            The room as it stands. Tap a table to say what is happening at it, or to
            show the guests its code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <BranchSwitcher branches={context.branches} current={branch} />

          {can(context.session.role, "manageTables") ? (
            <Link
              href={`/app/tables?branch=${branch.id}`}
              className="inline-flex min-h-tap items-center border-2 border-brand-sand bg-surface px-4 py-2.5 text-sm font-semibold text-brand-forest transition-colors hover:border-brand-forest"
            >
              Add or close tables
            </Link>
          ) : null}
        </div>
      </header>

      {floor.length === 0 ? (
        <p className="border-2 border-dashed border-brand-sand bg-surface/60 p-8 text-center text-sm text-ink-muted">
          This branch has no tables yet.
        </p>
      ) : (
        <div className="dash-enter" style={{ animationDelay: "80ms" }}>
          <FloorPlan
            tables={floor}
            canArrange={can(context.session.role, "manageTables")}
          />
        </div>
      )}

      <p className="max-w-prose border-s-4 border-brand-sand ps-5 text-sm leading-relaxed text-ink-subtle">
        A waiter sets these by hand for now. Once bills exist, “ordered” and “paid”
        will follow the bill on their own and nobody will tap them.
      </p>
    </div>
  );
}
