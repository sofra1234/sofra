"use client";

import { useActionState, useRef, useState } from "react";

import { ActionMessage, SubmitButton } from "@/components/dashboard/Form";
import {
  formatSize,
  maxMenuImageBytes,
  menuImageAccept,
  menuImageTypes,
  type MenuImage,
} from "@/domain/menu/image";
import type { Branch } from "@/domain/tenancy/types";
import { removeMenuImage, uploadMenuImage } from "@/server/actions/menu";
import { idle } from "@/server/actions/result";

/**
 * A photograph of the printed menu.
 *
 * The typed menu below it is what guests actually see and pay from.
 * This is the card itself — useful while a restaurant is still typing
 * its dishes in, and for anything the structured menu cannot carry,
 * like a page of Arabic calligraphy.
 *
 * The picker is limited to image types and the size is checked here
 * too, but neither is a control: `accept` is a hint a browser may
 * ignore and this check is a courtesy so somebody is told in a second
 * rather than after a slow upload. The server decides, on the bytes.
 */
export function MenuImageUpload({
  branch,
  image,
}: {
  branch: Branch;
  image: MenuImage | null;
}) {
  const [uploadResult, upload] = useActionState(uploadMenuImage, idle);
  const [removeResult, remove] = useActionState(removeMenuImage, idle);
  const [localProblem, setLocalProblem] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  return (
    <section className="border-2 border-brand-sand bg-surface p-6">
      <h2 className="flex items-center gap-2 font-display text-xl text-brand-forest">
        <span aria-hidden className="h-5 w-1 bg-brand-saffron" />
        Picture of the menu
      </h2>

      <p className="mt-2 max-w-prose text-sm text-ink-muted">
        Optional. A photo or scan of the printed card for {branch.name}. JPEG, PNG or
        WebP, up to {formatSize(maxMenuImageBytes)}. Guests still order from the
        prices below.
      </p>

      {image ? (
        <div className="mt-5 flex flex-wrap items-start gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data
              URL from our own store; next/image cannot optimise it. */}
          <img
            src={image.dataUrl}
            alt={`The printed menu for ${branch.name}`}
            className="max-h-56 w-auto max-w-full border-2 border-brand-sand"
          />

          <div className="text-sm text-ink-muted">
            <p>
              {image.contentType.replace("image/", "").toUpperCase()} ·{" "}
              {formatSize(image.byteSize)}
            </p>
            <p className="mt-1">
              Added {new Date(image.uploadedAt).toLocaleDateString("en-GB")}
            </p>

            <form action={remove} className="mt-4">
              <input type="hidden" name="branchId" value={branch.id} />
              <SubmitButton variant="danger" confirm="Remove the menu picture?">
                Remove it
              </SubmitButton>
            </form>

            <div className="mt-3">
              <ActionMessage result={removeResult} />
            </div>
          </div>
        </div>
      ) : null}

      <form
        action={(form) => {
          setLocalProblem(null);
          upload(form);
        }}
        className="mt-5 flex flex-wrap items-end gap-4"
      >
        <input type="hidden" name="branchId" value={branch.id} />

        <div>
          <label
            htmlFor="menu-image"
            className="block text-sm font-medium text-brand-forest"
          >
            {image ? "Replace it" : "Choose an image"}
          </label>

          <input
            ref={input}
            id="menu-image"
            name="image"
            type="file"
            accept={menuImageAccept}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              setChosen(file?.name ?? null);

              if (!file) {
                setLocalProblem(null);
                return;
              }

              if (file.size > maxMenuImageBytes) {
                setLocalProblem(
                  `That image is ${formatSize(file.size)}. The limit is ${formatSize(maxMenuImageBytes)}.`,
                );
                return;
              }

              setLocalProblem(
                (menuImageTypes as readonly string[]).includes(file.type)
                  ? null
                  : "Pick a JPEG, PNG or WebP image.",
              );
            }}
            className="mt-1.5 block min-h-tap w-full max-w-sm border-2 border-brand-sand bg-surface text-sm text-ink file:me-4 file:h-[2.75rem] file:cursor-pointer file:border-0 file:border-e-2 file:border-brand-sand file:bg-brand-limestone file:px-4 file:text-sm file:font-semibold file:text-brand-forest hover:file:bg-brand-sand"
          />

          {chosen ? (
            <p className="mt-1.5 text-xs text-ink-subtle">Chosen: {chosen}</p>
          ) : null}
        </div>

        <SubmitButton>{image ? "Replace" : "Upload"}</SubmitButton>
      </form>

      <div className="mt-3">
        {localProblem ? (
          <p role="status" className="border-s-4 border-critical ps-3 text-sm font-medium text-critical">
            {localProblem}
          </p>
        ) : (
          <ActionMessage result={uploadResult} />
        )}
      </div>
    </section>
  );
}
