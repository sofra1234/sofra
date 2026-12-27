import { describe, expect, it } from "vitest";

import {
  checkMenuImage,
  maxDishImageBytes,
  maxMenuImageBytes,
  menuImageTypes,
  sniffImageType,
} from "@/domain/menu/image";

/** A buffer that starts with the given signature and is otherwise noise. */
function withSignature(signature: readonly number[], length = 64): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes.set(signature, 0);
  return bytes;
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const WEBP = [
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
];

describe("recognising an image", () => {
  it("reads the real formats", () => {
    expect(sniffImageType(withSignature(PNG))).toBe("image/png");
    expect(sniffImageType(withSignature(JPEG))).toBe("image/jpeg");
    expect(sniffImageType(withSignature(WEBP))).toBe("image/webp");
  });

  it("refuses an SVG, whatever it is called", () => {
    // SVG is a document that can carry script, which is exactly why it
    // is not on the list.
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">');
    expect(sniffImageType(svg)).toBeNull();
    expect(checkMenuImage(svg).ok).toBe(false);
  });

  it("refuses HTML dressed as a picture", () => {
    const html = new TextEncoder().encode("<!doctype html><script>alert(1)</script>");
    expect(checkMenuImage(html).ok).toBe(false);
  });

  it("refuses a Windows executable", () => {
    expect(checkMenuImage(withSignature([0x4d, 0x5a])).ok).toBe(false);
  });

  it("refuses a PHP script", () => {
    const php = new TextEncoder().encode("<?php system($_GET['c']); ?>");
    expect(checkMenuImage(php).ok).toBe(false);
  });

  it("refuses a truncated signature", () => {
    expect(sniffImageType(new Uint8Array(PNG.slice(0, 4)))).toBeNull();
  });

  it("refuses RIFF that is not WebP, such as a WAV", () => {
    const wav = withSignature([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);
    expect(sniffImageType(wav)).toBeNull();
  });
});

describe("checking an upload", () => {
  it("accepts a real image and reports what it is", () => {
    const checked = checkMenuImage(withSignature(PNG));

    expect(checked.ok).toBe(true);
    if (checked.ok) {
      expect(menuImageTypes).toContain(checked.contentType);
      expect(checked.contentType).toBe("image/png");
    }
  });

  it("refuses an empty file", () => {
    expect(checkMenuImage(new Uint8Array(0)).ok).toBe(false);
  });

  it("refuses anything over the limit, even a real image", () => {
    const huge = withSignature(PNG, maxMenuImageBytes + 1);
    const checked = checkMenuImage(huge);

    expect(checked.ok).toBe(false);
    if (!checked.ok) expect(checked.reason).toContain("limit");
  });

  it("accepts a file exactly on the limit", () => {
    expect(checkMenuImage(withSignature(PNG, maxMenuImageBytes)).ok).toBe(true);
  });
});

describe("the dish photo limit", () => {
  it("is tighter than the menu card's", () => {
    // A branch has one card but can have a hundred dishes, and every
    // one of them is held in memory until there is an object store.
    expect(maxDishImageBytes).toBeLessThan(maxMenuImageBytes);
  });

  it("refuses a photo that would pass as a menu card", () => {
    const between = withSignature(PNG, maxDishImageBytes + 1);

    expect(checkMenuImage(between, maxDishImageBytes).ok).toBe(false);
    expect(checkMenuImage(between, maxMenuImageBytes).ok).toBe(true);
  });

  it("still judges a dish photo by its bytes, not its size", () => {
    const script = new TextEncoder().encode("<?php system($_GET['c']); ?>");
    expect(checkMenuImage(script, maxDishImageBytes).ok).toBe(false);
  });
});
