import { readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";

/**
 * Pixel size of a PNG, JPEG, WebP or GIF, read from the file header. Post
 * images get it as width/height so the browser reserves their space before
 * they load. Returns null for any other format (SVG has no fixed size).
 */
export function imageSize(
  file: string,
): { width: number; height: number } | null {
  const buf = readFileSync(file);
  const ascii = (start: number, end: number) =>
    buf.toString("latin1", start, end);

  if (ascii(1, 4) === "PNG") {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (ascii(0, 3) === "GIF") {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
    const chunk = ascii(12, 16);
    if (chunk === "VP8 ") {
      return {
        width: buf.readUInt16LE(26) & 0x3fff,
        height: buf.readUInt16LE(28) & 0x3fff,
      };
    }
    if (chunk === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    if (chunk === "VP8X") {
      return {
        width: buf.readUIntLE(24, 3) + 1,
        height: buf.readUIntLE(27, 3) + 1,
      };
    }
    return null;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    // Walk the JPEG segments to the frame header (SOFn), which holds the size.
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) return null;
      const marker = buf[offset + 1];
      const isFrame =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isFrame) {
        return {
          width: buf.readUInt16BE(offset + 7),
          height: buf.readUInt16BE(offset + 5),
        };
      }
      offset += 2 + buf.readUInt16BE(offset + 2);
    }
  }
  return null;
}

/**
 * Size of a site image (`/blog/…`) from its file in `publicDir`. Null for
 * another site's image or any problem reading the file.
 */
export function publicImageSize(
  src: string,
  publicDir = join(process.cwd(), "public"),
): { width: number; height: number } | null {
  // Site paths only; `//host/…` is another site.
  if (!src.startsWith("/") || src.startsWith("//")) return null;
  try {
    const root = resolve(publicDir);
    const file = join(root, decodeURIComponent(src.replace(/[?#].*$/, "")));
    // join() resolves `..`, so this keeps reads inside publicDir.
    if (!file.startsWith(root + sep)) return null;
    return imageSize(file);
  } catch {
    // Missing, unreadable or truncated file: a broken image, not a failed build.
    return null;
  }
}
