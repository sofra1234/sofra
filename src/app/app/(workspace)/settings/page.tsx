import type { Metadata } from "next";

import { AddBranchForm } from "@/components/dashboard/AddBranchForm";
import { requirePermission } from "@/server/auth/guard";
import { getStore } from "@/server/store";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const context = await requirePermission("manageSettings");
  const store = await getStore();
  const branches = await store.listBranches(context.restaurant.id);

  const details = [
    { label: "Restaurant", value: context.restaurant.name },
    { label: "Name in Arabic", value: context.restaurant.nameArabic ?? "Not set" },
    { label: "Currency", value: context.restaurant.currency },
    { label: "Status", value: context.restaurant.status },
    {
      label: "Trial ends",
      value: context.restaurant.trialEndsAt
        ? new Date(context.restaurant.trialEndsAt).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "—",
    },
  ];

  return (
    <div className="space-y-10">
      <header className="dash-enter">
        <h1 className="font-display text-3xl text-brand-forest">Settings</h1>
        <p className="mt-2 max-w-prose text-base text-ink-muted">
          Your account and your branches.
        </p>
      </header>

      <section className="dash-enter overflow-hidden rounded-card border border-line bg-surface p-6">
        <h2 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
          <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
          Your account
        </h2>

        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {details.map((detail) => (
            <div key={detail.label}>
              <dt className="text-xs uppercase tracking-wider text-ink-subtle">
                {detail.label}
              </dt>
              <dd className="mt-1 text-sm text-brand-forest">
                {detail.label === "Status" ? (
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs capitalize ${
                      detail.value === "active"
                        ? "bg-positive/10 text-positive"
                        : detail.value === "suspended"
                          ? "bg-critical/10 text-critical"
                          : "bg-brand-saffron/20 text-brand-forest"
                    }`}
                  >
                    {detail.value}
                  </span>
                ) : (
                  detail.value
                )}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 text-xs leading-relaxed text-ink-subtle">
          Changing your restaurant name, currency or plan is not self-service yet — get
          in touch and we will change it for you.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl text-brand-forest">Branches</h2>

        <ul className="mt-4 overflow-hidden rounded-card border border-line bg-surface">
          {branches.map((branch) => (
            <li
              key={branch.id}
              className="dash-row flex flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-4 first:border-t-0"
            >
              <div>
                <p className="font-medium text-brand-forest">
                  {branch.name}
                  {branch.nameArabic ? (
                    <span className="ms-3 text-sm font-normal text-ink-muted">
                      <bdi dir="rtl" lang="ar">{branch.nameArabic}</bdi>
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-ink-subtle">
                  {branch.addressLine ? `${branch.addressLine}, ` : ""}
                  {branch.city}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-6">
          <AddBranchForm />
        </div>
      </section>
    </div>
  );
}
