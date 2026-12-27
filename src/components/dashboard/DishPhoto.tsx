"use client";

import { useState, useTransition } from "react";

import {
  formatSize,
  maxDishImageBytes,
  menuImageAccept,
  menuImageTypes,
  type MenuImage,
} from "@/domain/menu/image";
import { removeItemImage, uploadItemImage } from "@/server/actions/menu";
import { idle } from "@/server/actions/result";

/**
 * One dish's photograph, as a square at the start of its row.
 *
 * The square is the control. Choosing a file sends it straight away —
 * a menu has dozens of dishes, and an Upload button on every row would
 * be dozens of extra taps and a much noisier page.
 *
 * The action is called directly with a FormData rather than through a
 * form submit: there is no form to submit here, only a picker, and
 * driving the action is both simpler and easier to follow than
 * synthesising a submit event.
 *
 * `accept` narrows the picker and the size is checked here too, but
 * neither is a control — the server decides what the file really is by
 * reading its bytes.
 */
export function DishPhoto({
  itemId,
  itemName,
  image,
}: {
  itemId: string;
  itemName: string;
  image: MenuImage | null;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = `dish-photo-${itemId}`;

  function send(file: File | null) {
    setProblem(null);

    if (file) {
      if (file.size > maxDishImageBytes) {
        setProblem(
          `${formatSize(file.size)} is over the ${formatSize(maxDishImageBytes)} limit.`,
        );
        return;
      }

      if (!(menuImageTypes as readonly string[]).includes(file.type)) {
        setProblem("Pick a JPEG, PNG or WebP.");
        return;
      }
    }

    startTransition(async () => {
      const form = new FormData();
      form.set("id", itemId);
      if (file) form.set("image", file);

      const result = await (file ? uploadItemImage : removeItemImage)(idle, form);
      if (result.status === "error") setProblem(result.message);
    });
  }

  return (
    <div className="group relative h-14 w-14 shrink-0">
      <input
        id={inputId}
        type="file"
        accept={menuImageAccept}
        className="sr-only"
        onChange={(event) => send(event.currentTarget.files?.[0] ?? null)}
      />

      <label
        htmlFor={inputId}
        title={
          problem ??
          (image
            ? `Replace the photo of ${itemName}`
            : `Add a photo of ${itemName} — up to ${formatSize(maxDishImageBytes)}`)
        }
        className={`flex h-full w-full cursor-pointer items-center justify-center overflow-hidden border-2 transition-colors ${
          problem
            ? "border-critical bg-critical/10"
            : "border-brand-sand bg-brand-limestone/60 hover:border-brand-forest"
        } ${pending ? "opacity-50" : ""}`}
      >
        {image ? (
          /* eslint-disable-next-line @next/next/no-img-element -- a data
             URL from our own store; next/image cannot optimise it. */
          <img
            src={image.dataUrl}
            alt={itemName}
            className="h-full w-full object-cover"
          />
        ) : (
          <span aria-hidden className="text-lg leading-none text-ink-subtle">
            {problem ? "!" : "+"}
          </span>
        )}
        <span className="sr-only">
          {image ? `Replace the photo of ${itemName}` : `Add a photo of ${itemName}`}
        </span>
      </label>

      {image ? (
        <button
          type="button"
          onClick={() => send(null)}
          title={`Remove the photo of ${itemName}`}
          className="absolute -end-2 -top-2 flex h-6 w-6 items-center justify-center border-2 border-critical bg-surface text-sm font-bold leading-none text-critical opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
        >
          <span aria-hidden>×</span>
          <span className="sr-only">Remove the photo of {itemName}</span>
        </button>
      ) : null}

      {problem ? (
        <p role="status" className="sr-only">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
