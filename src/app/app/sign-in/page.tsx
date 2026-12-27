import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "@/components/dashboard/SignInForm";
import { LogoMark } from "@/components/marketing/Logo";
import { getServerEnv } from "@/config/env";
import { readSession } from "@/server/auth/session";
import { getStore } from "@/server/store";
import { DEMO_OWNER_EMAIL, DEMO_PASSWORD } from "@/server/store/seed";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function SignInPage() {
  const session = await readSession();

  if (session) {
    // A signed cookie is not proof the account still exists. Checking it
    // here is what stops this page and the dashboard redirecting at each
    // other when the two disagree.
    const account = await (await getStore()).getStaffAccount(session.accountId);

    if (account) {
      redirect("/app");
    }

    // The account is gone. Fall through and show the form — a server
    // component may not clear the cookie, and signing in overwrites it
    // anyway.
  }

  // Only ever shown against seeded data on the memory driver. A real
  // deployment runs on Supabase, where these accounts do not exist.
  const showDemoHint = getServerEnv().DATABASE_DRIVER === "memory";

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-brand-limestone/50 px-gutter py-12">
      <div className="dash-enter w-full max-w-sm">
        <div className="flex items-center gap-3 text-brand-forest">
          <LogoMark
            className="h-9 w-9"
            style={{ "--logo-accent": "rgb(var(--brand-saffron))" } as React.CSSProperties}
          />
          <span className="font-display text-2xl leading-none">sofra</span>
        </div>

        <h1 className="mt-8 font-display text-3xl text-brand-forest">
          Sign in to your <span className="text-brand-saffron">restaurant</span>
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Manage your tables, codes, menu and prices.
        </p>

        <div className="mt-8 overflow-hidden rounded-card border border-line bg-surface">
          <span
            aria-hidden
            className="dash-rule block h-1 w-full bg-gradient-to-r from-brand-forest via-brand-olive to-brand-saffron"
          />
          <div className="p-6">
            <SignInForm />
          </div>
        </div>

        {showDemoHint ? (
          <div className="mt-6 rounded-card border border-dashed border-brand-sand bg-surface/60 p-4 text-sm text-ink-muted">
            <p className="font-medium text-brand-forest">Demo data</p>
            <p className="mt-1.5 leading-relaxed">
              This build runs on an in-memory store seeded with one restaurant.
              Sign in as{" "}
              <code className="rounded bg-brand-limestone px-1.5 py-0.5 text-xs text-brand-forest">
                {DEMO_OWNER_EMAIL}
              </code>{" "}
              with the password{" "}
              <code className="rounded bg-brand-limestone px-1.5 py-0.5 text-xs text-brand-forest">
                {DEMO_PASSWORD}
              </code>
              . Everything you change is lost when the server restarts.
            </p>
          </div>
        ) : null}
      </div>
    </main>
  );
}
