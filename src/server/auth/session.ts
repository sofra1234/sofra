import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { getServerEnv } from "@/config/env";
import type { RestaurantId, StaffAccountId, StaffRole } from "@/domain/tenancy/types";

/**
 * Dashboard sessions.
 *
 * A signed cookie carrying who you are and which restaurant you belong to.
 * No server-side session table, which keeps the memory driver honest — but
 * it does mean a session cannot be revoked before it expires, so the
 * lifetime is deliberately short and rotating SESSION_SECRET signs everyone
 * out at once.
 *
 * The restaurant id travels in the cookie rather than the URL. A dashboard
 * that reads the tenant from a path segment is one typo away from showing
 * someone another restaurant's takings.
 */

const COOKIE_NAME = "sofra_session";
const LIFETIME_SECONDS = 60 * 60 * 12;

export type Session = {
  accountId: StaffAccountId;
  restaurantId: RestaurantId;
  role: StaffRole;
  email: string;
  name: string;
  /** Seconds since the epoch. */
  expiresAt: number;
};

function sign(payload: string): string {
  return createHmac("sha256", getServerEnv().SESSION_SECRET).update(payload).digest("base64url");
}

function encode(session: Session): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(value: string): Session | null {
  const separator = value.lastIndexOf(".");
  if (separator <= 0) {
    return null;
  }

  const payload = value.slice(0, separator);
  const signature = value.slice(separator + 1);

  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);

  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;

    if (typeof session.expiresAt !== "number" || session.expiresAt * 1000 < Date.now()) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

export async function createSession(
  input: Omit<Session, "expiresAt">,
): Promise<void> {
  const session: Session = {
    ...input,
    expiresAt: Math.floor(Date.now() / 1000) + LIFETIME_SECONDS,
  };

  const store = await cookies();

  store.set(COOKIE_NAME, encode(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: getServerEnv().NODE_ENV === "production",
    path: "/",
    maxAge: LIFETIME_SECONDS,
  });
}

export async function readSession(): Promise<Session | null> {
  const store = await cookies();
  const cookie = store.get(COOKIE_NAME);

  return cookie ? decode(cookie.value) : null;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
