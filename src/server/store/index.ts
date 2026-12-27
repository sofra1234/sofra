import "server-only";

import { getServerEnv } from "@/config/env";
import { createMemoryStore, withDeterministicIds } from "@/server/store/memory";
import { seedDemoData } from "@/server/store/seed";
import type { Store } from "@/server/store/types";

/**
 * The store, resolved from configuration.
 *
 * `server-only` at the top of this file is load-bearing: importing it from
 * a client component becomes a build error rather than a bundle containing
 * every restaurant's data access.
 *
 * Seeding happens once, lazily, and is cached across hot reloads along with
 * the data itself.
 */
const globalForStore = globalThis as unknown as { __sofraStore?: Promise<Store> };

async function build(): Promise<Store> {
  if (getServerEnv().DATABASE_DRIVER === "supabase") {
    // Deliberately not stubbed. A half-written adapter that silently returns
    // nothing is worse than a clear failure at startup.
    throw new Error(
      "The Supabase store is not implemented yet. Set DATABASE_DRIVER=memory.",
    );
  }

  const store = createMemoryStore();
  // The pepper already exists to make tokens unguessable; reusing it here
  // keeps the demo tokens stable without inventing a second secret.
  await withDeterministicIds(getServerEnv().TOKEN_HASH_PEPPER, () => seedDemoData(store));
  return store;
}

export function getStore(): Promise<Store> {
  globalForStore.__sofraStore ??= build();
  return globalForStore.__sofraStore;
}

export type { Store };
