import type { MenuImage } from "@/domain/menu/image";

import type { CurrencyCode } from "@/domain/money/currency";
import type { Money } from "@/domain/money";

/**
 * Tenancy.
 *
 * One installation serves many restaurants. Every record below except
 * `Restaurant` itself carries the id of the restaurant that owns it, and no
 * query may be written that does not filter on it — that single rule is
 * what keeps one restaurant from reading another's tables, prices or
 * takings.
 *
 * Ids are opaque strings. Nothing outside the store may construct one,
 * parse one, or assume it is a UUID.
 */

export type RestaurantId = string & { readonly __brand: "RestaurantId" };
export type BranchId = string & { readonly __brand: "BranchId" };
export type TableId = string & { readonly __brand: "TableId" };
export type MenuCategoryId = string & { readonly __brand: "MenuCategoryId" };
export type MenuItemId = string & { readonly __brand: "MenuItemId" };
export type StaffAccountId = string & { readonly __brand: "StaffAccountId" };

/**
 * What a restaurant's account is doing.
 *
 * `trialing` is the state every new restaurant starts in. `suspended` keeps
 * the data and the codes but stops the guest app from opening a bill, which
 * is what happens when a trial ends without a contract — deleting a
 * restaurant's menu because an invoice is late would be unforgivable.
 */
export type RestaurantStatus = "trialing" | "active" | "suspended";

export type Restaurant = {
  id: RestaurantId;
  /** URL-safe identifier, used in the guest app's paths. Immutable. */
  slug: string;
  name: string;
  nameArabic: string | null;
  status: RestaurantStatus;
  currency: CurrencyCode;
  /** Set while `status` is "trialing". Null once a contract is signed. */
  trialEndsAt: Date | null;
  /** Overrides `--restaurant-primary` in the guest app. Hex, or null. */
  primaryColour: string | null;
  createdAt: Date;
};

export type Branch = {
  id: BranchId;
  restaurantId: RestaurantId;
  name: string;
  nameArabic: string | null;
  addressLine: string | null;
  city: string;
  /**
   * A photograph of the printed menu, if the restaurant uploaded one.
   *
   * Per branch, like prices: the terrace and the room often hand out
   * different cards.
   */
  menuImage: MenuImage | null;
  createdAt: Date;
};

/**
 * A physical table.
 *
 * `label` is what the staff call it — "12", "Terrace 3", "Bar". It is shown
 * to guests and printed on the card, and it may be changed at any time.
 *
 * `token` is what the QR code carries. It is random, unguessable, and
 * belongs to the table rather than to any bill. Rotating it invalidates
 * every card already printed for that table, which is exactly what you want
 * when one has been photographed and posted somewhere.
 */
/**
 * What is happening at a table right now.
 *
 * Deliberately about the room, not about money: a bill is a separate
 * thing that does not exist yet. Today a waiter sets this; once bills
 * are real, "ordered" and "paid" will follow the bill and nobody will
 * touch them by hand.
 */
export type TableStatus = "empty" | "seated" | "ordered" | "paid";

export const tableStatuses = [
  { value: "empty", label: "Empty", hint: "Nobody seated" },
  { value: "seated", label: "Seated", hint: "Guests, no order yet" },
  { value: "ordered", label: "Ordered", hint: "Eating, not paid" },
  { value: "paid", label: "Paid", hint: "Settled, ready to clear" },
] as const satisfies readonly { value: TableStatus; label: string; hint: string }[];

export type DiningTable = {
  id: TableId;
  restaurantId: RestaurantId;
  branchId: BranchId;
  label: string;
  seats: number;
  token: string;
  /** An inactive table keeps its history but will not open a new session. */
  active: boolean;
  status: TableStatus;
  /** When the status last moved, so the floor can show how long a table has sat. */
  statusChangedAt: Date;
  /**
   * Where the table sits in the room, as a percentage of the plan's
   * width and height.
   *
   * Percentages rather than pixels because the plan has to survive a
   * phone, a till screen and a laptop, and a room laid out at one width
   * would be wrong at every other. Null means nobody has arranged this
   * table yet and the plan should put it somewhere sensible.
   */
  positionX: number | null;
  positionY: number | null;
  createdAt: Date;
  tokenRotatedAt: Date;
};

export type MenuCategory = {
  id: MenuCategoryId;
  restaurantId: RestaurantId;
  branchId: BranchId;
  name: string;
  nameArabic: string | null;
  /** Ascending. Ties are broken by name, so the order is always stable. */
  position: number;
};

export type MenuItem = {
  id: MenuItemId;
  restaurantId: RestaurantId;
  branchId: BranchId;
  categoryId: MenuCategoryId;
  name: string;
  nameArabic: string | null;
  description: string | null;
  descriptionArabic: string | null;
  price: Money;
  /** Unavailable items stay on the menu, greyed out, rather than vanishing. */
  available: boolean;
  /** A photograph of the dish, if the restaurant added one. */
  image: MenuImage | null;
  position: number;
};

/**
 * Who can do what.
 *
 * - `owner` — everything, including billing and other people's accounts.
 * - `manager` — tables, menu and prices for the branches they are given.
 * - `staff` — the floor screen only. No prices, no accounts, no settings.
 *
 * Deliberately only three. A permission matrix nobody can hold in their
 * head gets handed around as one shared owner login instead.
 */
export type StaffRole = "owner" | "manager" | "staff";

export type StaffAccount = {
  id: StaffAccountId;
  restaurantId: RestaurantId;
  email: string;
  name: string;
  role: StaffRole;
  /** Empty means every branch. Otherwise the branches this person may see. */
  branchIds: readonly BranchId[];
  passwordHash: string;
  createdAt: Date;
  lastSignedInAt: Date | null;
};

/** What a signed-in person is allowed to do, resolved from their role. */
export const permissions = {
  manageTables: ["owner", "manager"],
  manageMenu: ["owner", "manager"],
  manageStaff: ["owner"],
  manageSettings: ["owner"],
  viewFloor: ["owner", "manager", "staff"],
} as const satisfies Record<string, readonly StaffRole[]>;

export type Permission = keyof typeof permissions;

export function can(role: StaffRole, permission: Permission): boolean {
  return (permissions[permission] as readonly StaffRole[]).includes(role);
}
