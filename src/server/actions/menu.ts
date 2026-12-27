"use server";

import { revalidatePath } from "next/cache";

import {
  checkMenuImage,
  formatSize,
  maxDishImageBytes,
  maxMenuImageBytes,
} from "@/domain/menu/image";
import { parseMoneyInput } from "@/domain/money";
import type { BranchId, MenuCategoryId, MenuItemId } from "@/domain/tenancy/types";
import { requirePermission, resolveBranch } from "@/server/auth/guard";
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

/**
 * Stores a photograph of the printed menu for one branch.
 *
 * The file is checked by its bytes, never by the name or content type
 * the browser claims. Anything that is not a JPEG, PNG or WebP is
 * refused, so a script renamed to menu.png never reaches storage.
 *
 * It is kept as a data URL because this build has no object store yet.
 * That is fine for a four megabyte cap and a prototype, and wrong for
 * production: the Supabase driver should put the bytes in a bucket and
 * keep only the key.
 */
export async function uploadMenuImage(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const file = form.get("image");

  if (!(file instanceof File) || file.size === 0) {
    return failure("Choose an image first.", "image");
  }

  // Refuse before reading: a huge upload should not be pulled into
  // memory just to be told it was too big.
  if (file.size > maxMenuImageBytes) {
    return failure(
      `That image is ${formatSize(file.size)}. The limit is ${formatSize(maxMenuImageBytes)}.`,
      "image",
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkMenuImage(bytes);

  if (!checked.ok) {
    return failure(checked.reason, "image");
  }

  try {
    const context = await requirePermission("manageMenu");
    const branch = resolveBranch(context, text(form, "branchId"));

    await (await getStore()).setMenuImage(context.restaurant.id, branch.id, {
      dataUrl: `data:${checked.contentType};base64,${Buffer.from(bytes).toString("base64")}`,
      contentType: checked.contentType,
      byteSize: bytes.length,
      uploadedAt: new Date(),
    });
  } catch (error) {
    return fromThrown(error, "Could not save the image.");
  }

  revalidatePath("/app/menu");
  return success("Menu image saved.");
}

/** Removes the branch's menu photograph. */
export async function removeMenuImage(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  try {
    const context = await requirePermission("manageMenu");
    const branch = resolveBranch(context, text(form, "branchId"));

    await (await getStore()).setMenuImage(context.restaurant.id, branch.id, null);
  } catch (error) {
    return fromThrown(error, "Could not remove the image.");
  }

  revalidatePath("/app/menu");
  return success("Menu image removed.");
}

/**
 * Stores a photograph of one dish.
 *
 * Same byte-level check as the menu card, with a tighter cap: a branch
 * has one card but can have a hundred dishes, and all of them sit in
 * memory until there is an object store.
 */
export async function uploadItemImage(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id");
  const file = form.get("image");

  if (!id) {
    return failure("Which dish?");
  }

  if (!(file instanceof File) || file.size === 0) {
    return failure("Choose a photo first.", "image");
  }

  // Refuse before reading, so an oversized upload is never pulled into
  // memory just to be told it was too big.
  if (file.size > maxDishImageBytes) {
    return failure(
      `That photo is ${formatSize(file.size)}. The limit is ${formatSize(maxDishImageBytes)}.`,
      "image",
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkMenuImage(bytes, maxDishImageBytes);

  if (!checked.ok) {
    return failure(checked.reason, "image");
  }

  try {
    const { restaurant } = await requirePermission("manageMenu");

    await (await getStore()).setItemImage(restaurant.id, id as MenuItemId, {
      dataUrl: `data:${checked.contentType};base64,${Buffer.from(bytes).toString("base64")}`,
      contentType: checked.contentType,
      byteSize: bytes.length,
      uploadedAt: new Date(),
    });
  } catch (error) {
    return fromThrown(error, "Could not save the photo.");
  }

  revalidatePath("/app/menu");
  return success("Photo saved.");
}

/** Removes a dish's photograph. */
export async function removeItemImage(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id");

  if (!id) {
    return failure("Which dish?");
  }

  try {
    const { restaurant } = await requirePermission("manageMenu");
    await (await getStore()).setItemImage(restaurant.id, id as MenuItemId, null);
  } catch (error) {
    return fromThrown(error, "Could not remove the photo.");
  }

  revalidatePath("/app/menu");
  return success("Photo removed.");
}
