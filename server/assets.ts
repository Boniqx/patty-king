import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
const content: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
};

// Serve only files in the static export, never the project root or its private data.
export async function asset(pathname: string, range?: string) {
  const name =
    pathname === "/"
      ? "index.html"
      : pathname === "/admin" || pathname === "/admin/"
        ? "admin.html"
        : pathname.slice(1);
  const type = content[extname(name)];
  if (!type || !/^[a-zA-Z0-9_.@/-]+$/.test(name) || name.includes(".."))
    return null;
  const file = await readFile(join(process.cwd(), "out", name)).catch(
    () => null,
  );
  if (!file) return null;
  const headers: Record<string, string> = {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Cache-Control": name.startsWith("_next/static/")
      ? "public, max-age=31536000, immutable"
      : type.startsWith("text/html")
        ? "no-cache"
        : "public, max-age=3600",
    "Referrer-Policy": "same-origin",
  };
  if (type === "video/mp4") {
    headers["Accept-Ranges"] = "bytes";
    const m = range?.match(/^bytes=(\d+)-(\d*)$/);
    if (m) {
      const start = Number(m[1]),
        end = m[2] ? Math.min(Number(m[2]), file.length - 1) : file.length - 1;
      if (start > end)
        return {
          status: 416,
          headers: { ...headers, "Content-Range": "bytes */" + file.length },
          data: Buffer.alloc(0),
        };
      headers["Content-Range"] =
        "bytes " + start + "-" + end + "/" + file.length;
      return { status: 206, headers, data: file.subarray(start, end + 1) };
    }
  }
  return { status: 200, headers, data: file };
}
