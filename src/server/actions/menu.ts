"use server";

import { revalidatePath } from "next/cache";

import { parseMoneyInput } from "@/domain/money";
import type { BranchId, MenuCategoryId, MenuItemId } from "@/domain/tenancy/types";
import { requirePermission } from "@/server/auth/guard";
import { getStore } from "@/server/store";
import {
  failure,
  fromThrown,
  optionalText,
  success,
  text,
  type ActionResult,
} from "@/server/actions/result";

/**
 * Menu and prices.
 *
 * Prices arrive as the string the person typed. `parseMoneyInput` turns
 * "2.75" into minor units by string manipulation rather than multiplying
 * by 1000, because floating point would quietly make that 2749 fils every
 * so often. It also enforces the currency's decimal places: JOD has three,
 * so "2.7500" is rejected rather than silently rounded.
 */

export async function createCategory(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const name = text(form, "name");
  const branchId = text(form, "branchId") as BranchId;

  if (!name) {
    return failure("Give the section a name.", "name");
  }

  try {
    const { restaurant, branches } = await requirePermission("manageMenu");

    if (!branches.some((branch) => branch.id === branchId)) {
      return failure("That branch is not one you can edit.");
    }

    await (await getStore()).createCategory(restaurant.id, branchId, {
      name,
      nameArabic: optionalText(form, "nameArabic"),
    });
  } catch (error) {
    return fromThrown(error, "Could not add the section.");
  }

  revalidatePath("/app/menu");
  return success("Section added.");
}

export async function updateCategory(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as MenuCategoryId;
  const name = text(form, "name");

  if (!name) {
    return failure("Give the section a name.", "name");
  }

  try {
    const { restaurant } = await requirePermission("manageMenu");

    await (await getStore()).updateCategory(restaurant.id, id, {
      name,
      nameArabic: optionalText(form, "nameArabic"),
    });
  } catch (error) {
    return fromThrown(error, "Could not save the section.");
  }

  revalidatePath("/app/menu");
  return success("Saved.");
}

export async function deleteCategory(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as MenuCategoryId;

  try {
    const { restaurant } = await requirePermission("manageMenu");
    await (await getStore()).deleteCategory(restaurant.id, id);
  } catch (error) {
    return fromThrown(error, "Could not remove the section.");
  }

  revalidatePath("/app/menu");
  return success("Section removed.");
}

export async function createItem(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const name = text(form, "name");
  const branchId = text(form, "branchId") as BranchId;
  const categoryId = text(form, "categoryId") as MenuCategoryId;
  const priceInput = text(form, "price");

  if (!name) {
    return failure("Give the dish a name.", "name");
  }

  if (!categoryId) {
    return failure("Choose a section for it.", "categoryId");
  }

  try {
    const { restaurant, branches } = await requirePermission("manageMenu");

    if (!branches.some((branch) => branch.id === branchId)) {
      return failure("That branch is not one you can edit.");
    }

    const price = parseMoneyInput(priceInput, restaurant.currency);

    await (await getStore()).createItem(restaurant.id, branchId, {
      categoryId,
      name,
      nameArabic: optionalText(form, "nameArabic"),
      description: optionalText(form, "description"),
      descriptionArabic: optionalText(form, "descriptionArabic"),
      price,
    });
  } catch (error) {
    return fromThrown(error, "Could not add the dish.");
  }

  revalidatePath("/app/menu");
  return success("Dish added.");
}

export async function updateItem(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as MenuItemId;
  const name = text(form, "name");
  const priceInput = text(form, "price");

  if (!name) {
    return failure("Give the dish a name.", "name");
  }

  try {
    const { restaurant } = await requirePermission("manageMenu");
    const price = parseMoneyInput(priceInput, restaurant.currency);

    await (await getStore()).updateItem(restaurant.id, id, {
      name,
      nameArabic: optionalText(form, "nameArabic"),
      description: optionalText(form, "description"),
      descriptionArabic: optionalText(form, "descriptionArabic"),
      price,
    });
  } catch (error) {
    return fromThrown(error, "Could not save the dish.");
  }

  revalidatePath("/app/menu");
  return success("Saved.");
}

export async function setItemAvailable(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as MenuItemId;
  const available = text(form, "available") === "true";

  try {
    const { restaurant } = await requirePermission("manageMenu");
    await (await getStore()).updateItem(restaurant.id, id, { available });
  } catch (error) {
    return fromThrown(error, "Could not change the dish.");
  }

  revalidatePath("/app/menu");
  return success(available ? "Back on the menu." : "Marked as unavailable.");
}

export async function deleteItem(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as MenuItemId;

  try {
    const { restaurant } = await requirePermission("manageMenu");
    await (await getStore()).deleteItem(restaurant.id, id);
  } catch (error) {
    return fromThrown(error, "Could not remove the dish.");
  }

  revalidatePath("/app/menu");
  return success("Dish removed.");
}
