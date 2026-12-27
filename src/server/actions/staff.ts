"use server";

import { revalidatePath } from "next/cache";

import type { BranchId, StaffAccountId, StaffRole } from "@/domain/tenancy/types";
import { requirePermission } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { readSession } from "@/server/auth/session";
import { getStore } from "@/server/store";
import {
  failure,
  fromThrown,
  success,
  text,
  type ActionResult,
} from "@/server/actions/result";

/**
 * Staff accounts.
 *
 * Only an owner reaches any of this. The two rules worth stating: an owner
 * cannot remove or demote themselves out of existence, and a password set
 * here is set by the owner rather than emailed — there is no mail
 * infrastructure yet, and a reset link that goes nowhere is worse than
 * none.
 */

const MIN_PASSWORD_LENGTH = 12;

function parseRole(value: string): StaffRole | null {
  return value === "owner" || value === "manager" || value === "staff" ? value : null;
}

export async function createStaffAccount(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const email = text(form, "email").toLowerCase();
  const name = text(form, "name");
  const password = text(form, "password");
  const role = parseRole(text(form, "role"));
  const branchIds = form.getAll("branchIds").filter(
    (value): value is string => typeof value === "string",
  ) as BranchId[];

  if (!name) {
    return failure("Give them a name.", "name");
  }

  if (!email.includes("@")) {
    return failure("That does not look like an email address.", "email");
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return failure(
      `The password needs at least ${MIN_PASSWORD_LENGTH} characters.`,
      "password",
    );
  }

  if (!role) {
    return failure("Choose what they can do.", "role");
  }

  try {
    const { restaurant, branches } = await requirePermission("manageStaff");

    const unknown = branchIds.find(
      (id) => !branches.some((branch) => branch.id === id),
    );

    if (unknown) {
      return failure("One of those branches is not yours.");
    }

    await (await getStore()).createStaffAccount(restaurant.id, {
      email,
      name,
      role,
      passwordHash: await hashPassword(password),
      branchIds,
    });
  } catch (error) {
    return fromThrown(error, "Could not add them.");
  }

  revalidatePath("/app/team");
  return success(`${name} can sign in now.`);
}

export async function updateStaffRole(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as StaffAccountId;
  const role = parseRole(text(form, "role"));

  if (!role) {
    return failure("Choose what they can do.");
  }

  try {
    const session = await readSession();

    if (session?.accountId === id && role !== "owner") {
      return failure(
        "You cannot remove your own owner access. Ask another owner to do it.",
      );
    }

    const { restaurant } = await requirePermission("manageStaff");
    await (await getStore()).updateStaffAccount(restaurant.id, id, { role });
  } catch (error) {
    return fromThrown(error, "Could not change what they can do.");
  }

  revalidatePath("/app/team");
  return success("Saved.");
}

export async function resetStaffPassword(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as StaffAccountId;
  const password = text(form, "password");

  if (password.length < MIN_PASSWORD_LENGTH) {
    return failure(
      `The password needs at least ${MIN_PASSWORD_LENGTH} characters.`,
      "password",
    );
  }

  try {
    const { restaurant } = await requirePermission("manageStaff");

    await (await getStore()).updateStaffAccount(restaurant.id, id, {
      passwordHash: await hashPassword(password),
    });
  } catch (error) {
    return fromThrown(error, "Could not change the password.");
  }

  revalidatePath("/app/team");
  return success("Password changed. Tell them what it is in person.");
}

export async function deleteStaffAccount(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const id = text(form, "id") as StaffAccountId;

  try {
    const session = await readSession();

    if (session?.accountId === id) {
      return failure("You cannot remove your own account.");
    }

    const { restaurant } = await requirePermission("manageStaff");
    await (await getStore()).deleteStaffAccount(restaurant.id, id);
  } catch (error) {
    return fromThrown(error, "Could not remove them.");
  }

  revalidatePath("/app/team");
  return success("Removed.");
}
