"use client";

import { useActionState, useState } from "react";

import { DishPhoto } from "@/components/dashboard/DishPhoto";
import { ActionMessage, Field, SubmitButton } from "@/components/dashboard/Form";
import type { Branch, MenuCategory, MenuItem } from "@/domain/tenancy/types";
import {
  createCategory,
  createItem,
  deleteCategory,
  deleteItem,
  setItemAvailable,
  updateItem,
} from "@/server/actions/menu";
import { idle } from "@/server/actions/result";

/**
 * Menu and prices.
 *
 * Prices are typed as text, not as a number input. A number field invites
 * the browser's spinner and its locale-dependent decimal separator, and
 * JOD's three decimal places make both of those a liability — 12.500 is
 * twelve and a half dinars, and a field that helpfully turns it into 12.5
 * or 125 has cost someone real money.
 */

type Props = {
  branch: Branch;
  categories: readonly MenuCategory[];
  items: readonly MenuItem[];
  currency: string;
  /** Minor units per major: 1000 for JOD. Drives the placeholder and hint. */
  decimals: number;
};

function formatPrice(minor: number, decimals: number): string {
  const divisor = 10 ** decimals;
  return (minor / divisor).toFixed(decimals);
}

function AddCategoryForm({ branch }: { branch: Branch }) {
  const [result, action] = useActionState(createCategory, idle);

  return (
    <form action={action} className="border-2 border-brand-sand bg-surface p-6">
      <h2 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
        <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
        Add a section
      </h2>
      <input type="hidden" name="branchId" value={branch.id} />

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <Field label="Name" name="name" required placeholder="Mezze" />
        <Field
          label="Name in Arabic"
          name="nameArabic"
          dir="rtl"
          placeholder="مقبّلات"
        />
        <SubmitButton>Add section</SubmitButton>
      </div>

      <div className="mt-4">
        <ActionMessage result={result} />
      </div>
    </form>
  );
}

function AddItemForm({
  branch,
  categories,
  currency,
  decimals,
}: {
  branch: Branch;
  categories: readonly MenuCategory[];
  currency: string;
  decimals: number;
}) {
  const [result, action] = useActionState(createItem, idle);

  return (
    <form action={action} className="border-2 border-brand-sand bg-surface p-6">
      <h2 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
        <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
        Add a dish
      </h2>
      <input type="hidden" name="branchId" value={branch.id} />

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" required placeholder="Hummus" />
        <Field label="Name in Arabic" name="nameArabic" dir="rtl" placeholder="حمّص" />

        <div>
          <label
            htmlFor="new-item-category"
            className="block text-sm font-medium text-brand-forest"
          >
            Section
          </label>
          <select
            id="new-item-category"
            name="categoryId"
            required
            className="mt-1.5 w-full border-2 border-brand-sand bg-surface px-3 py-2.5 text-base text-ink"
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <Field
          label={`Price (${currency})`}
          name="price"
          required
          dir="ltr"
          inputMode="decimal"
          placeholder={decimals === 3 ? "2.750" : "2.75"}
          hint={
            decimals === 3
              ? "Three decimal places. 2.750 is two dinars and 750 fils."
              : `Up to ${decimals} decimal places.`
          }
        />

        <Field label="Description" name="description" className="sm:col-span-2" />
        <Field
          label="Description in Arabic"
          name="descriptionArabic"
          dir="rtl"
          className="sm:col-span-2"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <SubmitButton>Add dish</SubmitButton>
        <ActionMessage result={result} />
      </div>
    </form>
  );
}

function ItemRow({
  item,
  currency,
  decimals,
}: {
  item: MenuItem;
  currency: string;
  decimals: number;
}) {
  const [editing, setEditing] = useState(false);
  const [saveResult, save] = useActionState(updateItem, idle);
  const [availableResult, toggle] = useActionState(setItemAvailable, idle);
  const [deleteResult, remove] = useActionState(deleteItem, idle);

  const lastResult = [saveResult, availableResult, deleteResult].find(
    (result) => result.status !== "idle",
  );

  return (
    <li className="dash-row border-t-2 border-brand-sand first:border-t-0">
      {editing ? (
        <form
          action={save}
          onSubmit={() => setEditing(false)}
          className="grid gap-4 p-5 sm:grid-cols-2"
        >
          <input type="hidden" name="id" value={item.id} />
          <Field label="Name" name="name" defaultValue={item.name} required />
          <Field
            label="Name in Arabic"
            name="nameArabic"
            defaultValue={item.nameArabic ?? ""}
            dir="rtl"
          />
          <Field
            label={`Price (${currency})`}
            name="price"
            defaultValue={formatPrice(item.price.amountMinor, decimals)}
            dir="ltr"
            inputMode="decimal"
            required
          />
          <Field
            label="Description"
            name="description"
            defaultValue={item.description ?? ""}
          />
          <Field
            label="Description in Arabic"
            name="descriptionArabic"
            defaultValue={item.descriptionArabic ?? ""}
            dir="rtl"
            className="sm:col-span-2"
          />

          <div className="flex items-center gap-4 sm:col-span-2">
            <SubmitButton>Save</SubmitButton>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex min-h-tap items-center border-2 border-brand-sand px-4 text-sm font-semibold text-ink-muted transition-colors hover:border-brand-forest hover:text-brand-forest"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
          <DishPhoto itemId={item.id} itemName={item.name} image={item.image} />

          <div className="min-w-[10rem] flex-1">
            <p className="font-medium text-brand-forest">
              {item.name}
              {item.nameArabic ? (
                <span className="ms-3 text-sm font-normal text-ink-muted">
                  <bdi dir="rtl" lang="ar">{item.nameArabic}</bdi>
                </span>
              ) : null}
              {item.available ? null : (
                <span className="ms-2 bg-critical px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-brand-ivory">
                  Unavailable
                </span>
              )}
            </p>
            {item.description ? (
              <p className="mt-0.5 text-xs text-ink-subtle">{item.description}</p>
            ) : null}
          </div>

          <p
            className={`numeric px-2.5 py-1 font-medium tabular-nums ${
              item.available
                ? "bg-brand-forest/5 text-brand-forest"
                : "bg-brand-limestone text-ink-subtle line-through"
            }`}
          >
            {formatPrice(item.price.amountMinor, decimals)}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-tap items-center border-2 border-brand-sand px-4 text-sm font-semibold text-brand-forest transition-colors hover:border-brand-forest"
            >
              Edit
            </button>

            <form action={toggle}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="available" value={String(!item.available)} />
              <SubmitButton variant="quiet">
                {item.available ? "Mark unavailable" : "Back on"}
              </SubmitButton>
            </form>

            <form action={remove}>
              <input type="hidden" name="id" value={item.id} />
              <SubmitButton
                variant="quiet"
                confirm={`Remove ${item.name} from the menu?`}
                className="text-critical hover:text-critical"
              >
                Remove
              </SubmitButton>
            </form>
          </div>
        </div>
      )}

      {lastResult ? (
        <div className="px-5 pb-3">
          <ActionMessage result={lastResult} />
        </div>
      ) : null}
    </li>
  );
}

function CategoryBlock({
  category,
  items,
  currency,
  decimals,
}: {
  category: MenuCategory;
  items: readonly MenuItem[];
  currency: string;
  decimals: number;
}) {
  const [result, remove] = useActionState(deleteCategory, idle);

  return (
    <section className="dash-enter overflow-hidden border-2 border-brand-sand bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-brand-limestone/40 px-5 py-4">
        <h3 className="flex items-center gap-2.5 font-display text-lg text-brand-forest">
          <span aria-hidden className="h-4 w-1 rounded-full bg-brand-saffron" />
          {category.name}
          {category.nameArabic ? (
            <span className="ms-3 text-sm font-normal text-ink-muted">
              <bdi dir="rtl" lang="ar">{category.nameArabic}</bdi>
            </span>
          ) : null}
        </h3>

        <div className="flex items-center gap-4">
          <span className="text-xs text-ink-subtle">
            {items.length} {items.length === 1 ? "dish" : "dishes"}
          </span>
          <form action={remove}>
            <input type="hidden" name="id" value={category.id} />
            <SubmitButton
              variant="quiet"
              confirm={`Remove the ${category.name} section?`}
              className="text-critical hover:text-critical"
            >
              Remove section
            </SubmitButton>
          </form>
        </div>
      </header>

      {result.status !== "idle" ? (
        <div className="px-5 pt-3">
          <ActionMessage result={result} />
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-subtle">Nothing in this section yet.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <ItemRow key={item.id} item={item} currency={currency} decimals={decimals} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function MenuManager({ branch, categories, items, currency, decimals }: Props) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <AddCategoryForm branch={branch} />
        {categories.length > 0 ? (
          <AddItemForm
            branch={branch}
            categories={categories}
            currency={currency}
            decimals={decimals}
          />
        ) : (
          <p className="border border-dashed border-brand-sand bg-surface/60 p-6 text-sm text-ink-muted">
            Add a section first — Mezze, Grill, Drinks — and then you can add dishes to
            it.
          </p>
        )}
      </div>

      {categories.map((category) => (
        <CategoryBlock
          key={category.id}
          category={category}
          items={items.filter((item) => item.categoryId === category.id)}
          currency={currency}
          decimals={decimals}
        />
      ))}
    </div>
  );
}
