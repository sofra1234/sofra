"use server";

import { revalidatePath } from "next/cache";

import {
  tableStatuses,
  type BranchId,
  type TableId,
  type TableStatus,
} from "@/domain/tenancy/types";
import { requirePermission } from "@/server/auth/guard";
import { getStore } from "@/server/store";
import {
  failure,
  fromThrown,
  success,
  text,
  type ActionResult,
} from "@/server/actions/result";

/**
 * Table management.
 *
 * Every action re-reads the session and takes the restaurant id from it,
 * never from the form. A hidden field carrying a tenant id is a hidden
 * field someone can change.
 */

const MAX_SEATS = 40;

function parseSeats(raw: string): number | null {
  const seats = Number(raw);

  if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS) {
    return null;
  }

  return seats;
}

export async function createTable(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const label = text(form, "label");
  const seats = parseSeats(text(form, "seats") || "4");
  const branchId = text(form, "branchId") as BranchId;

  if (!label) {
    return failure("Give the table a name or number.", "label");
  }

  if (label.length > 40) {
    return failure("That name is too long for a table card.", "label");
  }

  if (seats === null) {
    return failure(`Seats must be a whole number between 1 and ${MAX_SEATS}.`, "seats");
  }

  try {
    const { restaurant, branches } = await requirePermission("manageTables");

    if (!branches.some((branch) => branch.id === branchId)) {
      return failure("That branch is not one you can edit.");
    }

    await (await getStore()).createTable(restaurant.id, branchId, { label, seats });
  } catch (error) {
    return fromThrown(error, "Could not add the table.");
  }

  revalidatePath("/app/tables");
  return success("Table added.");
}

export async function updateTable(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as TableId;
  const label = text(form, "label");
  const seats = parseSeats(text(form, "seats") || "4");

  if (!label) {
    return failure("Give the table a name or number.", "label");
  }

  if (seats === null) {
    return failure(`Seats must be a whole number between 1 and ${MAX_SEATS}.`, "seats");
  }

  try {
    const { restaurant } = await requirePermission("manageTables");
    await (await getStore()).updateTable(restaurant.id, id, { label, seats });
  } catch (error) {
    return fromThrown(error, "Could not save the table.");
  }

  revalidatePath("/app/tables");
  return success("Saved.");
}

export async function setTableActive(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as TableId;
  const active = text(form, "active") === "true";

  try {
    const { restaurant } = await requirePermission("manageTables");
    await (await getStore()).updateTable(restaurant.id, id, { active });
  } catch (error) {
    return fromThrown(error, "Could not change the table.");
  }

  revalidatePath("/app/tables");
  return success(active ? "Table is open again." : "Table is closed.");
}

/**
 * Issue a new token.
 *
 * Every card already printed for this table stops working immediately,
 * which is the whole point — but it means the confirmation copy in the UI
 * has to say so plainly before anyone presses it.
 */
export async function rotateTableToken(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as TableId;

  try {
    const { restaurant } = await requirePermission("manageTables");
    await (await getStore()).rotateTableToken(restaurant.id, id);
  } catch (error) {
    return fromThrown(error, "Could not issue a new code.");
  }

  revalidatePath("/app/tables");
  return success("New code issued. Reprint this table's card.");
}

export async function deleteTable(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as TableId;

  try {
    const { restaurant } = await requirePermission("manageTables");
    await (await getStore()).deleteTable(restaurant.id, id);
  } catch (error) {
    return fromThrown(error, "Could not remove the table.");
  }

  revalidatePath("/app/tables");
  return success("Table removed.");
}

export async function createBranch(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const name = text(form, "name");
  const city = text(form, "city");

  if (!name) {
    return failure("Give the branch a name.", "name");
  }

  if (!city) {
    return failure("Which city is it in?", "city");
  }

  try {
    const { restaurant } = await requirePermission("manageSettings");

    await (await getStore()).createBranch(restaurant.id, {
      name,
      nameArabic: text(form, "nameArabic") || null,
      city,
      addressLine: text(form, "addressLine") || null,
    });
  } catch (error) {
    return fromThrown(error, "Could not add the branch.");
  }

  revalidatePath("/app/tables");
  revalidatePath("/app/settings");
  return success("Branch added.");
}

/**
 * Moves one table between empty, seated, ordered and paid.
 *
 * The restaurant comes from the session and never from the form, so a
 * crafted post cannot reach another restaurant's floor. Every role that
 * can see the floor can change it: a waiter seating a table is the
 * ordinary case, not a privileged one.
 */
export async function setTableStatus(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id");
  const status = text(form, "status");

  if (!id) {
    return failure("Which table?");
  }

  if (!tableStatuses.some((entry) => entry.value === status)) {
    return failure("That is not a table state.");
  }

  try {
    const { restaurant } = await requirePermission("viewFloor");

    await (await getStore()).setTableStatus(
      restaurant.id,
      id as TableId,
      status as TableStatus,
    );
  } catch (error) {
    return fromThrown(error, "Could not change the table.");
  }

  revalidatePath("/app/floor");
  revalidatePath("/app/tables");
  revalidatePath("/app");
  return success();
}

/**
 * Places a table on the floor plan, or puts it back in the default row.
 *
 * Arranging the room is a change to the restaurant's setup rather than
 * to what is happening tonight, so it needs manageTables — a waiter can
 * move a table between states but cannot move the furniture.
 */
export async function setTablePosition(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id");

  if (!id) {
    return failure("Which table?");
  }

  const reset = text(form, "reset") === "true";
  const x = Number(text(form, "x"));
  const y = Number(text(form, "y"));

  if (!reset && (!Number.isFinite(x) || !Number.isFinite(y))) {
    return failure("That is not a place on the plan.");
  }

  try {
    const { restaurant } = await requirePermission("manageTables");

    await (await getStore()).setTablePosition(
      restaurant.id,
      id as TableId,
      reset ? null : { x, y },
    );
  } catch (error) {
    return fromThrown(error, "Could not move the table.");
  }

  revalidatePath("/app/floor");
  return success();
}
