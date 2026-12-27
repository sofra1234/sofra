import type { Metadata } from "next";
import Link from "next/link";

import { DashboardNav, type NavItem } from "@/components/dashboard/Nav";
import { LogoMark } from "@/components/marketing/Logo";
import { can } from "@/domain/tenancy/types";
import { signOut } from "@/server/actions/auth";
import { requireSession } from "@/server/auth/guard";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Sofra" },
  // Nothing in here should ever appear in a search result.
  robots: { index: false, follow: false },
};

/**
 * The dashboard shell.
 *
 * Guarded once, here, rather than page by page — a new page added under
 * this folder is protected by existing, which is the only arrangement that
 * survives someone being in a hurry. Pages still call `requirePermission`
 * for the narrower question of what this role may change.
 *
 * The header is forest rather than white so that the tool reads as the
 * brand's at a glance, and so the page below it can stay calm.
 */
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, restaurant } = await requireSession();

  const navigation: NavItem[] = [
    { label: "Overview", href: "/app", show: true },
    { label: "Tables & codes", href: "/app/tables", show: can(session.role, "manageTables") },
    { label: "Menu & prices", href: "/app/menu", show: can(session.role, "manageMenu") },
    { label: "Team", href: "/app/team", show: can(session.role, "manageStaff") },
    { label: "Settings", href: "/app/settings", show: can(session.role, "manageSettings") },
  ]
    .filter((item) => item.show)
    .map(({ label, href }) => ({ label, href }));

  const trialDaysLeft =
    restaurant.status === "trialing" && restaurant.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(restaurant.trialEndsAt).getTime() - Date.now()) / 86_400_000,
          ),
        )
      : null;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-brand-limestone/40">
      <header className="bg-brand-forest text-brand-ivory">
        <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-4 px-gutter py-3.5">
          <Link
            href="/app"
            className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
          >
            <LogoMark
              className="h-7 w-7"
              style={{ "--logo-accent": "rgb(var(--brand-saffron))" } as React.CSSProperties}
            />
            <span className="font-display text-xl leading-none">sofra</span>
          </Link>

          <div className="flex items-center gap-4">
            <div className="text-end">
              <p className="text-sm font-medium leading-tight">{restaurant.name}</p>
              <p className="text-xs leading-tight text-brand-sage">
                {session.name} ·{" "}
                <span className="text-brand-saffron">{session.role}</span>
              </p>
            </div>

            <form action={signOut}>
              <button
                type="submit"
                className="rounded-button border border-brand-ivory/25 px-3 py-2 text-sm text-brand-ivory/85 transition-colors hover:border-brand-saffron hover:text-brand-saffron"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>

        <DashboardNav items={navigation} />
      </header>

      {trialDaysLeft !== null ? (
        <p className="flex items-center justify-center gap-2.5 border-b border-brand-saffron/40 bg-brand-saffron/20 px-gutter py-2.5 text-center text-sm text-brand-forest">
          <span
            aria-hidden
            className="dash-pulse inline-block h-2 w-2 shrink-0 rounded-full bg-brand-saffron"
          />
          {trialDaysLeft > 0
            ? `Free trial — ${trialDaysLeft} ${trialDaysLeft === 1 ? "day" : "days"} left. Nothing is charged, and no card is held.`
            : "Your free trial has ended. Get in touch and we will keep you running."}
        </p>
      ) : null}

      {restaurant.status === "suspended" ? (
        <p className="border-b border-critical/30 bg-critical/10 px-gutter py-2.5 text-center text-sm text-critical">
          This account is suspended. Your data is safe, but guests cannot open a bill.
        </p>
      ) : null}

      <main className="mx-auto w-full max-w-content flex-1 px-gutter py-8">
        {children}
      </main>
    </div>
  );
}
