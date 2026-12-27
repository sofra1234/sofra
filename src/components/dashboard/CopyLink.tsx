"use client";

import { useState } from "react";

/**
 * The guest link for one table.
 *
 * The link itself is sixty-odd characters of token and was printed in
 * full on every row, which turned the list into a wall of noise and
 * still left you selecting it by hand. A button that says what it did
 * is more useful than the string it copied.
 */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard access can be refused outright. Leave the label
          // alone rather than claim a copy that did not happen.
        }
      }}
      className={`inline-flex min-h-tap items-center border-2 px-4 text-sm font-semibold transition-colors ${
        copied
          ? "border-positive bg-positive text-brand-ivory"
          : "border-brand-sand text-ink-muted hover:border-brand-forest hover:text-brand-forest"
      }`}
      title={url}
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
