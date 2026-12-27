import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { can, type Permission } from "@/domain/tenancy/types";
import { readSession, type Session } from "@/server/auth/session";
import { getStore } from "@/server/store";
import type { Branch, Restaurant } from "@/domain/tenancy/types";

/**
 * Where to send someone who is not signed in.
 *
 * On the app subdomain the dashboard is already at the root, so sending
 * them to /app/sign-in would give app.sofra.jo/app/sign-in — it works,
 * because middleware leaves /app paths alone, but it reads as a mistake.
 */
async function signInPath(): Promise<string> {
  const host = (await headers()).get("host")?.toLowerCase() ?? "";
  return host.startsWith("app.") ? "/sign-in" : "/app/sign-in";
}

/**
 * Guards.
 *
 * Every dashboard page and every action starts by calling one of these.
 * They return the restaurant alongside the session so that no caller ever
 * has to look a tenant up by an id taken from a URL or a form field —
 * which is the mistake that leaks one restaurant's data to another.
 */

export type DashboardContext = {
  session: Session;
  restaurant: Restaurant;
  /** Only the branches this account may see. Never the full list for staff. */
  branches: readonly Branch[];
};

/** Redirects to sign-in when there is no valid session. */
export async function requireSession(): Promise<DashboardContext> {
  const session = await readSession();

  if (!session) {
    redirect(await signInPath());
  }

  const store = await getStore();
  const restaurant = await store.getRestaurant(session.restaurantId);

  if (!restaurant) {
    // The account outlived its restaurant. Treat it as signed out rather
    // than rendering a dashboard with nothing behind it.
    redirect(await signInPath());
  }

  const all = await store.listBranches(restaurant.id);

  // Branch access lives on the account, not in the cookie, so revoking it
  // takes effect on the next request rather than when the session expires.
  const account = await store.getStaffAccount(session.accountId);

  if (!account || account.restaurantId !== restaurant.id) {
    redirect(await signInPath());
  }

  const branches =
    account.branchIds.length === 0
      ? all
      : all.filter((branch) => account.branchIds.includes(branch.id));

  return { session: { ...session, role: account.role }, restaurant, branches };
}

/** Redirects to the dashboard root when the role does not allow something. */
export async function requirePermission(
  permission: Permission,
): Promise<DashboardContext> {
  const context = await requireSession();

  if (!can(context.session.role, permission)) {
    redirect("/app");
  }

  return context;
}

/**
 * Resolve the branch being worked on.
 *
 * Takes the id from a query parameter, but only ever returns a branch that
 * belongs to this restaurant — an unknown or foreign id silently falls back
 * to the first one rather than erroring, because a stale bookmark should
 * not look like a crash.
 */
export function resolveBranch(
  context: DashboardContext,
  requestedId: string | undefined,
): Branch {
  const match = context.branches.find((branch) => branch.id === requestedId);
  const fallback = context.branches[0];

  if (!match && !fallback) {
    throw new Error("Restaurant has no branches");
  }

  return match ?? fallback!;
}
