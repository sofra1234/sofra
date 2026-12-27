import type { MenuImage } from "@/domain/menu/image";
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
  RestaurantStatus,
  StaffAccount,
  StaffAccountId,
  StaffRole,
  TableId,
  TableStatus,
} from "@/domain/tenancy/types";

/**
 * The storage interface.
 *
 * Every method that reads or writes tenant data takes a `RestaurantId` and
 * is required to filter on it. That is not a convention to remember — it is
 * in the signature, so a method that forgets cannot be written. The
 * Supabase implementation will add row-level security underneath as a
 * second line of defence, but this is the first.
 *
 * Methods return `null` rather than throwing when something is absent, and
 * throw `DomainError` only when a rule is broken.
 */
export type Store = {
  // Restaurants -----------------------------------------------------------
  listRestaurants(): Promise<readonly Restaurant[]>;
  getRestaurant(id: RestaurantId): Promise<Restaurant | null>;
  getRestaurantBySlug(slug: string): Promise<Restaurant | null>;
  createRestaurant(input: {
    name: string;
    nameArabic?: string | null;
    slug: string;
    currency: Restaurant["currency"];
    trialDays: number;
  }): Promise<Restaurant>;
  updateRestaurant(
    id: RestaurantId,
    changes: Partial<Pick<Restaurant, "name" | "nameArabic" | "status" | "primaryColour" | "trialEndsAt">>,
  ): Promise<Restaurant>;

  // Branches --------------------------------------------------------------
  listBranches(restaurantId: RestaurantId): Promise<readonly Branch[]>;
  getBranch(restaurantId: RestaurantId, id: BranchId): Promise<Branch | null>;
  createBranch(
    restaurantId: RestaurantId,
    input: { name: string; nameArabic?: string | null; city: string; addressLine?: string | null },
  ): Promise<Branch>;
  updateBranch(
    restaurantId: RestaurantId,
    id: BranchId,
    changes: Partial<Pick<Branch, "name" | "nameArabic" | "city" | "addressLine">>,
  ): Promise<Branch>;
  deleteBranch(restaurantId: RestaurantId, id: BranchId): Promise<void>;
  /** Replaces or clears the branch's menu photograph. */
  setMenuImage(
    restaurantId: RestaurantId,
    id: BranchId,
    image: MenuImage | null,
  ): Promise<Branch>;

  // Tables ----------------------------------------------------------------
  listTables(restaurantId: RestaurantId, branchId: BranchId): Promise<readonly DiningTable[]>;
  getTable(restaurantId: RestaurantId, id: TableId): Promise<DiningTable | null>;
  createTable(
    restaurantId: RestaurantId,
    branchId: BranchId,
    input: { label: string; seats: number },
  ): Promise<DiningTable>;
  updateTable(
    restaurantId: RestaurantId,
    id: TableId,
    changes: Partial<Pick<DiningTable, "label" | "seats" | "active">>,
  ): Promise<DiningTable>;
  /** Places a table on the floor plan. Percentages, both 0 to 100. */
  setTablePosition(
    restaurantId: RestaurantId,
    id: TableId,
    position: { x: number; y: number } | null,
  ): Promise<DiningTable>;
  /** Moves a table between empty, seated, ordered and paid. */
  setTableStatus(
    restaurantId: RestaurantId,
    id: TableId,
    status: TableStatus,
  ): Promise<DiningTable>;
  /** Issues a new token. Every card already printed for this table stops working. */
  rotateTableToken(restaurantId: RestaurantId, id: TableId): Promise<DiningTable>;
  deleteTable(restaurantId: RestaurantId, id: TableId): Promise<void>;

  // Menu ------------------------------------------------------------------
  listCategories(
    restaurantId: RestaurantId,
    branchId: BranchId,
  ): Promise<readonly MenuCategory[]>;
  createCategory(
    restaurantId: RestaurantId,
    branchId: BranchId,
    input: { name: string; nameArabic?: string | null },
  ): Promise<MenuCategory>;
  updateCategory(
    restaurantId: RestaurantId,
    id: MenuCategoryId,
    changes: Partial<Pick<MenuCategory, "name" | "nameArabic" | "position">>,
  ): Promise<MenuCategory>;
  deleteCategory(restaurantId: RestaurantId, id: MenuCategoryId): Promise<void>;

  listItems(restaurantId: RestaurantId, branchId: BranchId): Promise<readonly MenuItem[]>;
  createItem(
    restaurantId: RestaurantId,
    branchId: BranchId,
    input: {
      categoryId: MenuCategoryId;
      name: string;
      nameArabic?: string | null;
      description?: string | null;
      descriptionArabic?: string | null;
      price: Money;
    },
  ): Promise<MenuItem>;
  updateItem(
    restaurantId: RestaurantId,
    id: MenuItemId,
    changes: Partial<
      Pick<
        MenuItem,
        | "name"
        | "nameArabic"
        | "description"
        | "descriptionArabic"
        | "price"
        | "available"
        | "categoryId"
        | "position"
      >
    >,
  ): Promise<MenuItem>;
  deleteItem(restaurantId: RestaurantId, id: MenuItemId): Promise<void>;
  /** Replaces or clears a dish's photograph. */
  setItemImage(
    restaurantId: RestaurantId,
    id: MenuItemId,
    image: MenuImage | null,
  ): Promise<MenuItem>;

  // Staff -----------------------------------------------------------------
  listStaff(restaurantId: RestaurantId): Promise<readonly StaffAccount[]>;
  getStaffAccount(id: StaffAccountId): Promise<StaffAccount | null>;
  /** Across every restaurant: email is the sign-in identifier, so it is global. */
  findStaffByEmail(email: string): Promise<StaffAccount | null>;
  createStaffAccount(
    restaurantId: RestaurantId,
    input: {
      email: string;
      name: string;
      role: StaffRole;
      passwordHash: string;
      branchIds?: readonly BranchId[];
    },
  ): Promise<StaffAccount>;
  updateStaffAccount(
    restaurantId: RestaurantId,
    id: StaffAccountId,
    changes: Partial<Pick<StaffAccount, "name" | "role" | "branchIds" | "passwordHash">>,
  ): Promise<StaffAccount>;
  deleteStaffAccount(restaurantId: RestaurantId, id: StaffAccountId): Promise<void>;
  recordSignIn(id: StaffAccountId): Promise<void>;
};

export type { RestaurantStatus };
