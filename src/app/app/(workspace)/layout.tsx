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
 * this folder is protected by existing, which is the only arrangement
 * that survives someone being in a hurry. Pages still call
 * `requirePermission` for the narrower question of what this role may
 * change.
 *
 * A dark rail against a plain page. The rail carries everything that is
 * always true (who you are, where you can go) so the page itself holds
 * only what you came to do. Corners are square and edges are hard: this
 * is a tool somebody uses standing up, and soft cards floating on tinted
 * panels make it harder, not friendlier.
 */
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, restaurant } = await requireSession();

  const navigation: NavItem[] = [
    { label: "Overview", href: "/app", show: true },
    { label: "Floor", href: "/app/floor", show: can(session.role, "viewFloor") },
    { label: "Tables", href: "/app/tables", show: can(session.role, "manageTables") },
    { label: "Menu", href: "/app/menu", show: can(session.role, "manageMenu") },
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
    <div className="flex min-h-[100dvh] flex-col bg-brand-ivory lg:flex-row">
      <aside className="flex shrink-0 flex-col bg-brand-forest text-brand-ivory lg:w-60">
        <div className="flex items-center justify-between gap-4 px-5 py-4 lg:block">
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

          <p className="mt-0 text-end text-sm leading-tight lg:mt-4 lg:text-start">
            <span className="block font-medium">{restaurant.name}</span>
            <span className="block text-xs text-brand-sage">
              {session.name} · {session.role}
            </span>
          </p>
        </div>

        <div className="border-y border-white/10 py-1 lg:flex-1 lg:border-b-0">
          <DashboardNav items={navigation} />
        </div>

        {/* On a phone this sits between the nav and the page, so it
            shrinks to the corner rather than taking a full row of the
            first screenful. */}
        <form action={signOut} className="flex justify-end px-5 py-3 lg:block lg:py-4">
          <button
            type="submit"
            className="min-h-tap border-2 border-white/25 px-4 text-sm font-medium text-brand-ivory transition-colors hover:border-brand-saffron hover:text-brand-saffron lg:w-full"
          >
            Sign out
          </button>
        </form>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {trialDaysLeft !== null ? (
          <p className="flex items-center gap-2.5 border-b-2 border-brand-charcoal bg-brand-saffron px-5 py-2.5 text-sm font-medium text-brand-charcoal">
            <span
              aria-hidden
              className="dash-pulse inline-block h-2 w-2 shrink-0 rounded-full bg-brand-charcoal"
            />
            {trialDaysLeft > 0
              ? `Free trial — ${trialDaysLeft} ${trialDaysLeft === 1 ? "day" : "days"} left. Nothing is charged, and no card is held.`
              : "Your free trial has ended. Get in touch and we will keep you running."}
          </p>
        ) : null}

        {restaurant.status === "suspended" ? (
          <p className="border-b-2 border-critical bg-critical/10 px-5 py-2.5 text-sm font-medium text-critical">
            This account is suspended. Your data is safe, but guests cannot open a
            bill.
          </p>
        ) : null}

        <main className="w-full max-w-content flex-1 px-5 py-8">{children}</main>
      </div>
    </div>
  );
}
