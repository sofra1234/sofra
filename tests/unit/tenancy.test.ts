import { describe, expect, it } from "vitest";

import { money } from "@/domain/money";
import { isDomainError } from "@/domain/errors";
import { can } from "@/domain/tenancy/types";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  createMemoryStore,
  newTableToken,
  withDeterministicIds,
} from "@/server/store/memory";
import type { Store } from "@/server/store/types";

function freshStore(): Store {
  return createMemoryStore({ shared: false });
}

async function twoRestaurants(store: Store) {
  const a = await store.createRestaurant({
    name: "Zaytoun",
    slug: "zaytoun",
    currency: "JOD",
    trialDays: 30,
  });

  const b = await store.createRestaurant({
    name: "Rumi",
    slug: "rumi",
    currency: "JOD",
    trialDays: 30,
  });

  const branchA = await store.createBranch(a.id, { name: "Rainbow", city: "Amman" });
  const branchB = await store.createBranch(b.id, { name: "Sweifieh", city: "Amman" });

  return { a, b, branchA, branchB };
}

describe("tenant isolation", () => {
  it("does not return another restaurant's table by id", async () => {
    const store = freshStore();
    const { a, b, branchA } = await twoRestaurants(store);

    const table = await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });

    expect(await store.getTable(a.id, table.id)).not.toBeNull();
    expect(await store.getTable(b.id, table.id)).toBeNull();
  });

  it("refuses to update another restaurant's table", async () => {
    const store = freshStore();
    const { a, b, branchA } = await twoRestaurants(store);

    const table = await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });

    await expect(
      store.updateTable(b.id, table.id, { label: "hijacked" }),
    ).rejects.toSatisfy(isDomainError);

    expect((await store.getTable(a.id, table.id))?.label).toBe("01");
  });

  it("refuses to delete another restaurant's table", async () => {
    const store = freshStore();
    const { a, b, branchA } = await twoRestaurants(store);

    const table = await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });
    await store.deleteTable(b.id, table.id);

    expect(await store.getTable(a.id, table.id)).not.toBeNull();
  });

  it("refuses to rotate another restaurant's token", async () => {
    const store = freshStore();
    const { a, b, branchA } = await twoRestaurants(store);

    const table = await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });

    await expect(store.rotateTableToken(b.id, table.id)).rejects.toSatisfy(isDomainError);
    expect((await store.getTable(a.id, table.id))?.token).toBe(table.token);
  });

  it("lists only its own tables", async () => {
    const store = freshStore();
    const { a, b, branchA, branchB } = await twoRestaurants(store);

    await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });
    await store.createTable(b.id, branchB.id, { label: "01", seats: 4 });

    expect(await store.listTables(a.id, branchB.id)).toHaveLength(0);
  });

  it("refuses to price another restaurant's menu item", async () => {
    const store = freshStore();
    const { a, b, branchA } = await twoRestaurants(store);

    const category = await store.createCategory(a.id, branchA.id, { name: "Mezze" });
    const item = await store.createItem(a.id, branchA.id, {
      categoryId: category.id,
      name: "Hummus",
      price: money(2750, "JOD"),
    });

    await expect(
      store.updateItem(b.id, item.id, { price: money(1, "JOD") }),
    ).rejects.toSatisfy(isDomainError);
  });
});

describe("tables", () => {
  it("rejects two tables with the same label in one branch", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    await store.createTable(a.id, branchA.id, { label: "12", seats: 4 });

    await expect(
      store.createTable(a.id, branchA.id, { label: " 12 ", seats: 2 }),
    ).rejects.toSatisfy(isDomainError);
  });

  it("allows the same label in different branches", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);
    const second = await store.createBranch(a.id, { name: "Abdoun", city: "Amman" });

    await store.createTable(a.id, branchA.id, { label: "12", seats: 4 });

    await expect(
      store.createTable(a.id, second.id, { label: "12", seats: 4 }),
    ).resolves.toMatchObject({ label: "12" });
  });

  it("gives every table a different token", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    const tokens = new Set<string>();

    for (let index = 0; index < 25; index += 1) {
      const table = await store.createTable(a.id, branchA.id, {
        label: String(index),
        seats: 4,
      });
      tokens.add(table.token);
    }

    expect(tokens.size).toBe(25);
  });

  it("changes the token when it is rotated", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    const table = await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });
    const rotated = await store.rotateTableToken(a.id, table.id);

    expect(rotated.token).not.toBe(table.token);
  });

  it("sorts labels the way a person reads them", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    for (const label of ["10", "2", "1"]) {
      await store.createTable(a.id, branchA.id, { label, seats: 4 });
    }

    const tables = await store.listTables(a.id, branchA.id);
    expect(tables.map((table) => table.label)).toEqual(["1", "2", "10"]);
  });

  it("produces tokens that are URL-safe and long enough", () => {
    const token = newTableToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThanOrEqual(20);
  });
});

describe("guard rails", () => {
  it("keeps at least one branch", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    await expect(store.deleteBranch(a.id, branchA.id)).rejects.toSatisfy(isDomainError);
  });

  it("will not delete a category that still has dishes", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    const category = await store.createCategory(a.id, branchA.id, { name: "Mezze" });
    await store.createItem(a.id, branchA.id, {
      categoryId: category.id,
      name: "Hummus",
      price: money(2750, "JOD"),
    });

    await expect(store.deleteCategory(a.id, category.id)).rejects.toSatisfy(isDomainError);
  });

  it("keeps at least one owner", async () => {
    const store = freshStore();
    const { a } = await twoRestaurants(store);

    const owner = await store.createStaffAccount(a.id, {
      email: "owner@example.test",
      name: "Owner",
      role: "owner",
      passwordHash: "x",
    });

    await expect(
      store.updateStaffAccount(a.id, owner.id, { role: "manager" }),
    ).rejects.toSatisfy(isDomainError);

    await expect(store.deleteStaffAccount(a.id, owner.id)).rejects.toSatisfy(isDomainError);
  });

  it("will not reuse an email across restaurants", async () => {
    const store = freshStore();
    const { a, b } = await twoRestaurants(store);

    await store.createStaffAccount(a.id, {
      email: "Same@Example.test",
      name: "One",
      role: "owner",
      passwordHash: "x",
    });

    await expect(
      store.createStaffAccount(b.id, {
        email: "same@example.test",
        name: "Two",
        role: "owner",
        passwordHash: "x",
      }),
    ).rejects.toSatisfy(isDomainError);
  });

  it("does not let a caller mutate the store through a returned object", async () => {
    const store = freshStore();
    const { a, branchA } = await twoRestaurants(store);

    const table = await store.createTable(a.id, branchA.id, { label: "01", seats: 4 });
    (table as { label: string }).label = "tampered";

    expect((await store.getTable(a.id, table.id))?.label).toBe("01");
  });
});

describe("permissions", () => {
  it("lets an owner do everything", () => {
    expect(can("owner", "manageStaff")).toBe(true);
    expect(can("owner", "manageSettings")).toBe(true);
    expect(can("owner", "manageMenu")).toBe(true);
  });

  it("keeps a manager out of the team and settings", () => {
    expect(can("manager", "manageTables")).toBe(true);
    expect(can("manager", "manageMenu")).toBe(true);
    expect(can("manager", "manageStaff")).toBe(false);
    expect(can("manager", "manageSettings")).toBe(false);
  });

  it("lets staff see the floor and change nothing", () => {
    expect(can("staff", "viewFloor")).toBe(true);
    expect(can("staff", "manageTables")).toBe(false);
    expect(can("staff", "manageMenu")).toBe(false);
  });
});

describe("passwords", () => {
  it("accepts the right password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    await expect(verifyPassword("correct horse battery staple", hash)).resolves.toBe(true);
  });

  it("rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse battery staple");
    await expect(verifyPassword("correct horse battery stapl", hash)).resolves.toBe(false);
  });

  it("salts, so the same password hashes differently each time", async () => {
    const [first, second] = await Promise.all([
      hashPassword("same password"),
      hashPassword("same password"),
    ]);

    expect(first).not.toBe(second);
    await expect(verifyPassword("same password", second)).resolves.toBe(true);
  });

  it("stores no part of the password in the hash", async () => {
    const hash = await hashPassword("hunter2-hunter2-hunter2");
    expect(hash).not.toContain("hunter2");
  });

  it("returns false rather than throwing on a corrupt hash", async () => {
    for (const bad of ["", "nonsense", "scrypt$x$8$1$aa$bb", "bcrypt$1$2$3$4$5"]) {
      await expect(verifyPassword("anything", bad)).resolves.toBe(false);
    }
  });
}, 30_000);

describe("deterministic seeding", () => {
  it("gives the same ids every time, so a session survives a restart", async () => {
    // Sequential on purpose: seeding runs once per process behind a cached
    // promise, and the id counter is module state.
    const seedOnce = async () => {
      const store = createMemoryStore({ shared: false });

      return withDeterministicIds("test-secret", async () => {
          const restaurant = await store.createRestaurant({
            name: "Zaytoun",
            slug: "zaytoun",
            currency: "JOD",
            trialDays: 30,
          });

          const branch = await store.createBranch(restaurant.id, {
            name: "Rainbow",
            city: "Amman",
          });

          const table = await store.createTable(restaurant.id, branch.id, {
            label: "01",
            seats: 4,
          });

        return { restaurant: restaurant.id, branch: branch.id, token: table.token };
      });
    };

    const first = await seedOnce();
    const second = await seedOnce();

    expect(first).toEqual(second);

    // Reproducible must not mean guessable: the token is HMAC output, not
    // a counter dressed up.
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(first.token).not.toMatch(/\d{4}/);
  });

  it("derives a different token under a different secret", async () => {
    const tokenFor = async (secret: string) => {
      const store = createMemoryStore({ shared: false });

      return withDeterministicIds(secret, async () => {
        const restaurant = await store.createRestaurant({
          name: "Zaytoun",
          slug: "zaytoun",
          currency: "JOD",
          trialDays: 30,
        });

        const branch = await store.createBranch(restaurant.id, {
          name: "Rainbow",
          city: "Amman",
        });

        const table = await store.createTable(restaurant.id, branch.id, {
          label: "01",
          seats: 4,
        });

        return table.token;
      });
    };

    expect(await tokenFor("secret-one")).not.toBe(await tokenFor("secret-two"));
  });

  it("goes back to random ids once seeding is done", async () => {
    const store = createMemoryStore({ shared: false });

    const restaurant = await withDeterministicIds("test-secret", () =>
      store.createRestaurant({
        name: "Zaytoun",
        slug: "zaytoun",
        currency: "JOD",
        trialDays: 30,
      }),
    );

    const branch = await store.createBranch(restaurant.id, {
      name: "Rainbow",
      city: "Amman",
    });

    const [a, b] = await Promise.all([
      store.createTable(restaurant.id, branch.id, { label: "01", seats: 4 }),
      store.createTable(restaurant.id, branch.id, { label: "02", seats: 4 }),
    ]);

    expect(a.token).not.toBe(b.token);
  });
});
