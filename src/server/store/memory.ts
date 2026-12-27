import { createHmac, randomBytes, randomUUID } from "node:crypto";

import { DomainError } from "@/domain/errors";
import type { Money } from "@/domain/money";
import type {
  Branch,
  BranchId,
  DiningTable,
  MenuCategory,
  MenuCategoryId,
  MenuItem,
  MenuItemId,
  Restaurant,
  RestaurantId,
  StaffAccount,
  StaffAccountId,
  TableId,
} from "@/domain/tenancy/types";
import type { Store } from "@/server/store/types";

/**
 * In-memory store.
 *
 * Everything lives in process and disappears when it restarts. That is the
 * point: it lets the dashboard be built, demonstrated and tested with no
 * database, no credentials and no setup, and it makes the Supabase
 * implementation a drop-in rather than a rewrite.
 *
 * It is not a cache and must never be used in production. `createStore`
 * refuses to hand it out when NODE_ENV is production and the driver has
 * not been set to memory deliberately.
 */

type Tables = {
  restaurants: Restaurant[];
  branches: Branch[];
  tables: DiningTable[];
  categories: MenuCategory[];
  items: MenuItem[];
  staff: StaffAccount[];
};

/**
 * Survive hot reloads.
 *
 * Next.js re-evaluates modules on every edit in development. Without this,
 * adding a table and then saving a file would lose it, which makes the
 * dashboard impossible to work on.
 */
const globalForStore = globalThis as unknown as { __sofraMemoryStore?: Tables };

function emptyTables(): Tables {
  return { restaurants: [], branches: [], tables: [], categories: [], items: [], staff: [] };
}

/**
 * Reproducible ids while seeding.
 *
 * Serverless hosts run many short-lived instances, each of which builds its
 * own copy of this store. With random ids, the account id inside a session
 * cookie would not exist on the next instance, so a signed-in person would
 * be bounced back to sign-in — and since the sign-in page sends people with
 * a cookie to the dashboard, the two would redirect at each other forever.
 *
 * So the demo rows have to come out the same on every instance. Ids may be
 * a plain sequence: they are internal, and knowing one buys nothing without
 * a session. Table tokens may NOT. A token is the only thing standing
 * between a stranger and a table's bill, so it is derived by HMAC from a
 * server-side secret instead: identical on every instance, and no more
 * guessable than a random one unless the secret leaks.
 *
 * The counter is module state, so two seedings running at once would
 * interleave. That cannot happen in practice: `getStore` caches the seeding
 * promise, so it runs exactly once per process. Do not call this
 * concurrently.
 */
let seedSecret: string | null = null;
let sequence = 0;

export function withDeterministicIds<T>(secret: string, run: () => Promise<T>): Promise<T> {
  seedSecret = secret;
  sequence = 0;

  return run().finally(() => {
    seedSecret = null;
  });
}

function newId(): string {
  if (seedSecret === null) {
    return randomUUID();
  }

  sequence += 1;
  // UUID-shaped so nothing downstream has to care which branch produced it.
  const hex = sequence.toString(16).padStart(12, "0");
  return `00000000-0000-4000-8000-${hex}`;
}

/**
 * A table token.
 *
 * 128 bits either way. Random for a table somebody creates; derived from
 * the seed secret for the demo rows, so a printed card still works after
 * the process that printed it has gone.
 */
export function newTableToken(): string {
  if (seedSecret === null) {
    return randomBytes(16).toString("base64url");
  }

  sequence += 1;

  return createHmac("sha256", seedSecret)
    .update(`table-token:${sequence}`)
    .digest()
    .subarray(0, 16)
    .toString("base64url");
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, Math.round(value * 100) / 100));
}

function notFound(what: string): never {
  throw new DomainError("INVALID_INPUT", {
    internalMessage: `${what} does not exist, or belongs to another restaurant`,
  });
}

export function createMemoryStore(options: { shared?: boolean } = {}): Store {
  // Tests pass shared: false so that one test's restaurants cannot be seen
  // by the next. Everything else shares the process-wide tables.
  const shared = options.shared ?? true;

  const data = shared
    ? (globalForStore.__sofraMemoryStore ??= emptyTables())
    : emptyTables();

  /** Copy on read, so a caller cannot mutate the store by holding a reference. */
  const clone = <T>(value: T): T => structuredClone(value);

  const nextPosition = (values: ReadonlyArray<{ position: number }>) =>
    values.reduce((highest, value) => Math.max(highest, value.position), -1) + 1;

  return {
    // Restaurants ---------------------------------------------------------
    async listRestaurants() {
      return clone(data.restaurants).sort((a, b) => a.name.localeCompare(b.name));
    },

    async getRestaurant(id) {
      return clone(data.restaurants.find((r) => r.id === id) ?? null);
    },

    async getRestaurantBySlug(slug) {
      return clone(data.restaurants.find((r) => r.slug === slug) ?? null);
    },

    async createRestaurant(input) {
      if (data.restaurants.some((r) => r.slug === input.slug)) {
        throw new DomainError("INVALID_INPUT", {
          internalMessage: `slug "${input.slug}" is already taken`,
        });
      }

      const now = new Date();
      const trialEndsAt = new Date(now);
      trialEndsAt.setDate(trialEndsAt.getDate() + input.trialDays);

      const restaurant: Restaurant = {
        id: newId() as RestaurantId,
        slug: input.slug,
        name: input.name,
        nameArabic: input.nameArabic ?? null,
        status: "trialing",
        currency: input.currency,
        trialEndsAt,
        primaryColour: null,
        createdAt: now,
      };

      data.restaurants.push(restaurant);
      return clone(restaurant);
    },

    async updateRestaurant(id, changes) {
      const restaurant = data.restaurants.find((r) => r.id === id);
      if (!restaurant) notFound("restaurant");

      Object.assign(restaurant, changes);
      return clone(restaurant);
    },

    // Branches ------------------------------------------------------------
    async listBranches(restaurantId) {
      return clone(
        data.branches
          .filter((b) => b.restaurantId === restaurantId)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
      );
    },

    async getBranch(restaurantId, id) {
      return clone(
        data.branches.find((b) => b.id === id && b.restaurantId === restaurantId) ?? null,
      );
    },

    async createBranch(restaurantId, input) {
      const branch: Branch = {
        id: newId() as BranchId,
        restaurantId,
        name: input.name,
        nameArabic: input.nameArabic ?? null,
        city: input.city,
        menuImage: null,
        addressLine: input.addressLine ?? null,
        createdAt: new Date(),
      };

      data.branches.push(branch);
      return clone(branch);
    },

    async updateBranch(restaurantId, id, changes) {
      const branch = data.branches.find(
        (b) => b.id === id && b.restaurantId === restaurantId,
      );
      if (!branch) notFound("branch");

      Object.assign(branch, changes);
      return clone(branch);
    },

    async setMenuImage(restaurantId, id, image) {
      const branch = data.branches.find(
        (b) => b.id === id && b.restaurantId === restaurantId,
      );

      if (!branch) notFound("branch");

      branch.menuImage = image;
      return clone(branch);
    },

    async deleteBranch(restaurantId, id) {
      const remaining = data.branches.filter((b) => b.restaurantId === restaurantId);

      if (remaining.length <= 1) {
        throw new DomainError("INVALID_INPUT", {
          internalMessage: "a restaurant must keep at least one branch",
        });
      }

      // Everything hanging off the branch goes with it.
      data.tables = data.tables.filter((t) => t.branchId !== id);
      data.items = data.items.filter((i) => i.branchId !== id);
      data.categories = data.categories.filter((c) => c.branchId !== id);
      data.branches = data.branches.filter(
        (b) => !(b.id === id && b.restaurantId === restaurantId),
      );
    },

    // Tables --------------------------------------------------------------
    async listTables(restaurantId, branchId) {
      return clone(
        data.tables
          .filter((t) => t.restaurantId === restaurantId && t.branchId === branchId)
          // Natural order: "2" before "10", and names after numbers.
          .sort((a, b) =>
            a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" }),
          ),
      );
    },

    async getTable(restaurantId, id) {
      return clone(
        data.tables.find((t) => t.id === id && t.restaurantId === restaurantId) ?? null,
      );
    },

    async createTable(restaurantId, branchId, input) {
      const duplicate = data.tables.some(
        (t) =>
          t.branchId === branchId &&
          t.label.trim().toLowerCase() === input.label.trim().toLowerCase(),
      );

      if (duplicate) {
        throw new DomainError("INVALID_INPUT", {
          internalMessage: `branch already has a table labelled "${input.label}"`,
        });
      }

      const now = new Date();
      const table: DiningTable = {
        id: newId() as TableId,
        restaurantId,
        branchId,
        label: input.label.trim(),
        seats: input.seats,
        token: newTableToken(),
        active: true,
        status: "empty",
        statusChangedAt: now,
        positionX: null,
        positionY: null,
        createdAt: now,
        tokenRotatedAt: now,
      };

      data.tables.push(table);
      return clone(table);
    },

    async updateTable(restaurantId, id, changes) {
      const table = data.tables.find((t) => t.id === id && t.restaurantId === restaurantId);
      if (!table) notFound("table");

      if (changes.label !== undefined) {
        const duplicate = data.tables.some(
          (other) =>
            other.id !== id &&
            other.branchId === table.branchId &&
            other.label.trim().toLowerCase() === changes.label!.trim().toLowerCase(),
        );

        if (duplicate) {
          throw new DomainError("INVALID_INPUT", {
            internalMessage: `branch already has a table labelled "${changes.label}"`,
          });
        }
      }

      Object.assign(table, changes);
      if (changes.label !== undefined) {
        table.label = changes.label.trim();
      }

      // Closing a table takes it out of service, so whatever was
      // happening there is over. Leaving it "ordered" would strand a
      // table on the floor plan that nobody can clear.
      if (changes.active === false && table.status !== "empty") {
        table.status = "empty";
        table.statusChangedAt = new Date();
      }

      return clone(table);
    },

    async setTablePosition(restaurantId, id, position) {
      const table = data.tables.find(
        (t) => t.id === id && t.restaurantId === restaurantId,
      );

      if (!table) notFound("table");

      if (position === null) {
        table.positionX = null;
        table.positionY = null;
        return clone(table);
      }

      // Clamped rather than rejected: a drag that ends a few pixels off
      // the edge means "put it at the edge", not "throw an error at me".
      table.positionX = clampPercent(position.x);
      table.positionY = clampPercent(position.y);
      return clone(table);
    },

    async setTableStatus(restaurantId, id, status) {
      const table = data.tables.find(
        (t) => t.id === id && t.restaurantId === restaurantId,
      );

      if (!table) notFound("table");

      // A closed table is not in service, so it cannot be seated or
      // ordering. Letting it go there would put a table on the floor
      // plan that no guest can actually pay from.
      if (!table.active && status !== "empty") {
        throw new DomainError("INVALID_INPUT", {
          internalMessage: "a closed table can only be empty",
        });
      }

      table.status = status;
      table.statusChangedAt = new Date();
      return clone(table);
    },

    async rotateTableToken(restaurantId, id) {
      const table = data.tables.find((t) => t.id === id && t.restaurantId === restaurantId);
      if (!table) notFound("table");

      table.token = newTableToken();
      table.tokenRotatedAt = new Date();
      return clone(table);
    },

    async deleteTable(restaurantId, id) {
      data.tables = data.tables.filter(
        (t) => !(t.id === id && t.restaurantId === restaurantId),
      );
    },

    // Menu ----------------------------------------------------------------
    async listCategories(restaurantId, branchId) {
      return clone(
        data.categories
          .filter((c) => c.restaurantId === restaurantId && c.branchId === branchId)
          .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
      );
    },

    async createCategory(restaurantId, branchId, input) {
      const siblings = data.categories.filter((c) => c.branchId === branchId);

      const category: MenuCategory = {
        id: newId() as MenuCategoryId,
        restaurantId,
        branchId,
        name: input.name.trim(),
        nameArabic: input.nameArabic ?? null,
        position: nextPosition(siblings),
      };

      data.categories.push(category);
      return clone(category);
    },

    async updateCategory(restaurantId, id, changes) {
      const category = data.categories.find(
        (c) => c.id === id && c.restaurantId === restaurantId,
      );
      if (!category) notFound("category");

      Object.assign(category, changes);
      return clone(category);
    },

    async deleteCategory(restaurantId, id) {
      const hasItems = data.items.some(
        (i) => i.categoryId === id && i.restaurantId === restaurantId,
      );

      if (hasItems) {
        throw new DomainError("INVALID_INPUT", {
          internalMessage: "move or delete this category's items first",
        });
      }

      data.categories = data.categories.filter(
        (c) => !(c.id === id && c.restaurantId === restaurantId),
      );
    },

    async listItems(restaurantId, branchId) {
      return clone(
        data.items
          .filter((i) => i.restaurantId === restaurantId && i.branchId === branchId)
          .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
      );
    },

    async createItem(restaurantId, branchId, input) {
      const category = data.categories.find(
        (c) => c.id === input.categoryId && c.restaurantId === restaurantId,
      );
      if (!category) notFound("category");

      const siblings = data.items.filter((i) => i.categoryId === input.categoryId);

      const item: MenuItem = {
        id: newId() as MenuItemId,
        restaurantId,
        branchId,
        categoryId: input.categoryId,
        name: input.name.trim(),
        nameArabic: input.nameArabic ?? null,
        description: input.description ?? null,
        descriptionArabic: input.descriptionArabic ?? null,
        price: input.price,
        available: true,
        image: null,
        position: nextPosition(siblings),
      };

      data.items.push(item);
      return clone(item);
    },

    async updateItem(restaurantId, id, changes) {
      const item = data.items.find((i) => i.id === id && i.restaurantId === restaurantId);
      if (!item) notFound("menu item");

      Object.assign(item, changes);
      return clone(item);
    },

    async setItemImage(restaurantId, id, image) {
      const item = data.items.find(
        (i) => i.id === id && i.restaurantId === restaurantId,
      );

      if (!item) notFound("menu item");

      item.image = image;
      return clone(item);
    },

    async deleteItem(restaurantId, id) {
      data.items = data.items.filter(
        (i) => !(i.id === id && i.restaurantId === restaurantId),
      );
    },

    // Staff ---------------------------------------------------------------
    async listStaff(restaurantId) {
      return clone(
        data.staff
          .filter((s) => s.restaurantId === restaurantId)
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    },

    async getStaffAccount(id) {
      return clone(data.staff.find((s) => s.id === id) ?? null);
    },

    async findStaffByEmail(email) {
      const normalised = email.trim().toLowerCase();
      return clone(data.staff.find((s) => s.email === normalised) ?? null);
    },

    async createStaffAccount(restaurantId, input) {
      const normalised = input.email.trim().toLowerCase();

      if (data.staff.some((s) => s.email === normalised)) {
        throw new DomainError("INVALID_INPUT", {
          internalMessage: "that email already has an account",
        });
      }

      const account: StaffAccount = {
        id: newId() as StaffAccountId,
        restaurantId,
        email: normalised,
        name: input.name.trim(),
        role: input.role,
        branchIds: input.branchIds ?? [],
        passwordHash: input.passwordHash,
        createdAt: new Date(),
        lastSignedInAt: null,
      };

      data.staff.push(account);
      return clone(account);
    },

    async updateStaffAccount(restaurantId, id, changes) {
      const account = data.staff.find(
        (s) => s.id === id && s.restaurantId === restaurantId,
      );
      if (!account) notFound("staff account");

      if (changes.role && account.role === "owner" && changes.role !== "owner") {
        const owners = data.staff.filter(
          (s) => s.restaurantId === restaurantId && s.role === "owner",
        );

        if (owners.length <= 1) {
          throw new DomainError("INVALID_INPUT", {
            internalMessage: "a restaurant must keep at least one owner",
          });
        }
      }

      Object.assign(account, changes);
      return clone(account);
    },

    async deleteStaffAccount(restaurantId, id) {
      const account = data.staff.find(
        (s) => s.id === id && s.restaurantId === restaurantId,
      );
      if (!account) return;

      if (account.role === "owner") {
        const owners = data.staff.filter(
          (s) => s.restaurantId === restaurantId && s.role === "owner",
        );

        if (owners.length <= 1) {
          throw new DomainError("INVALID_INPUT", {
            internalMessage: "a restaurant must keep at least one owner",
          });
        }
      }

      data.staff = data.staff.filter((s) => s.id !== id);
    },

    async recordSignIn(id) {
      const account = data.staff.find((s) => s.id === id);
      if (account) {
        account.lastSignedInAt = new Date();
      }
    },
  };
}

export type { Tables, Money };
