/**
 * Menu images.
 *
 * A photograph or scan of the printed menu, uploaded by the restaurant.
 *
 * "An image" is one of the easier things to lie about on the way into a
 * server, so nothing here trusts the browser. The name a browser sends
 * can be anything, the content type it sends can be anything, and a
 * file called menu.png can hold whatever its author liked. The only
 * fact worth acting on is what the bytes themselves say.
 */

export type MenuImage = {
  /** A data URL. Safe in an <img> because the format is known raster. */
  readonly dataUrl: string;
  readonly contentType: MenuImageType;
  readonly byteSize: number;
  readonly uploadedAt: Date;
};

/**
 * The formats allowed.
 *
 * SVG is missing on purpose and must stay missing: it is a document,
 * not a picture, and it can carry script that runs with the page's
 * privileges the moment anyone opens it directly. Every format here is
 * raster and inert.
 */
export const menuImageTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export type MenuImageType = (typeof menuImageTypes)[number];

/** Big enough for a phone photo of a whole menu card. */
export const maxMenuImageBytes = 4 * 1024 * 1024;

/**
 * Dish photos are capped lower on purpose.
 *
 * A branch has one menu card but can have a hundred dishes, and every
 * one of these is held in memory until there is an object store. One
 * generous limit repeated a hundred times is how a prototype runs out
 * of memory.
 */
export const maxDishImageBytes = 1024 * 1024;

export const menuImageAccept = menuImageTypes.join(",");

export type MenuImageCheck =
  | { ok: false; reason: string }
  | { ok: true; contentType: MenuImageType };

/**
 * Decides what a sequence of bytes actually is.
 *
 * Signatures only — no decoding, no library. The point is not to prove
 * the file is a valid image but to prove it is not something else
 * wearing an image's name.
 */
export function sniffImageType(bytes: Uint8Array): MenuImageType | null {
  if (
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length > 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

/**
 * Everything that has to be true before an upload is kept.
 *
 * The sniffed type wins over the declared one, so a script renamed to
 * .png is refused on its contents rather than on its label.
 */
export function checkMenuImage(
  bytes: Uint8Array,
  maxBytes: number = maxMenuImageBytes,
): MenuImageCheck {
  if (bytes.length === 0) {
    return { ok: false, reason: "That file is empty." };
  }

  if (bytes.length > maxBytes) {
    return {
      ok: false,
      reason: `That image is ${formatSize(bytes.length)}. The limit is ${formatSize(maxBytes)}.`,
    };
  }

  const contentType = sniffImageType(bytes);

  if (contentType === null) {
    return { ok: false, reason: "That is not a JPEG, PNG or WebP image." };
  }

  return { ok: true, contentType };
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
