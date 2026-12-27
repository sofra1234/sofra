"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { Branch } from "@/domain/tenancy/types";

/**
 * Which branch is being worked on.
 *
 * The choice lives in the URL rather than in state, so a manager can
 * bookmark one branch's tables and a link pasted into a group chat opens
 * the same thing for everybody.
 */
export function BranchSwitcher({
  branches,
  current,
}: {
  branches: readonly Branch[];
  current: Branch;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  if (branches.length < 2) {
    return (
      <p className="text-sm text-ink-subtle">
        {current.name} · {current.city}
      </p>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="branch-switcher" className="text-sm text-ink-muted">
        Branch
      </label>
      <select
        id="branch-switcher"
        value={current.id}
        onChange={(event) => {
          const next = new URLSearchParams(params.toString());
          next.set("branch", event.target.value);
          router.push(`${pathname}?${next.toString()}`);
        }}
        className="min-h-tap rounded-button border border-line bg-surface px-3 py-2 text-sm text-brand-forest"
      >
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
          </option>
        ))}
      </select>
    </div>
  );
}
