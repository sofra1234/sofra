"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createSession, destroySession } from "@/server/auth/session";
import { verifyPassword } from "@/server/auth/password";
import { getStore } from "@/server/store";
import { failure, fromThrown, text, type ActionResult } from "@/server/actions/result";

/** On app.<domain> the dashboard is the root, so the /app prefix is dropped. */
async function dashboardPath(path: string): Promise<string> {
  const host = (await headers()).get("host")?.toLowerCase() ?? "";
  const suffix = path === "/" ? "" : path;
  return host.startsWith("app.") ? suffix || "/" : `/app${suffix}`;
}

/**
 * Sign in.
 *
 * One message for every failure — unknown email, wrong password, suspended
 * restaurant — so the form cannot be used to discover which emails have
 * accounts. The password is still verified against a dummy hash when the
 * email is unknown, so the response takes the same time either way.
 */
const DUMMY_HASH =
  "scrypt$131072$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function signIn(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const email = text(form, "email").toLowerCase();
  const password = text(form, "password");

  if (!email || !password) {
    return failure("Enter your email and password.");
  }

  try {
    const store = await getStore();
    const account = await store.findStaffByEmail(email);

    const valid = await verifyPassword(password, account?.passwordHash ?? DUMMY_HASH);

    if (!account || !valid) {
      return failure("That email and password do not match an account.");
    }

    const restaurant = await store.getRestaurant(account.restaurantId);

    if (!restaurant) {
      return failure("That email and password do not match an account.");
    }

    if (restaurant.status === "suspended") {
      return failure(
        "This account is suspended. Please contact us and we will sort it out.",
      );
    }

    await store.recordSignIn(account.id);

    await createSession({
      accountId: account.id,
      restaurantId: account.restaurantId,
      role: account.role,
      email: account.email,
      name: account.name,
    });
  } catch (error) {
    return fromThrown(error, "Could not sign you in. Try again in a moment.");
  }

  redirect(await dashboardPath("/"));
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect(await dashboardPath("/sign-in"));
}
