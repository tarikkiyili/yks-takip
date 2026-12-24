// "out" klasörünü GitHub Pages gibi sunan küçük yerel sunucu. Yalnızca denemek içindir.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

const OUT = path.resolve("out");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const PORT = Number(process.env.PORT ?? 3000);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png",
};
const isFile = (file) => stat(file).then((info) => info.isFile(), () => false);

createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (BASE && (pathname === "/" || pathname === BASE)) {
    response.writeHead(302, { Location: `${BASE}/` }).end();
    return;
  }
  const inside = pathname.startsWith(`${BASE}/`);
  const target = path.join(OUT, inside ? pathname.slice(BASE.length) : "404.html");
  let file = target;
  let status = 200;
  if (!target.startsWith(OUT)) file = path.join(OUT, "404.html");
  if (!(await isFile(file))) file = path.join(target, "index.html");
  if (!inside || !file.startsWith(OUT) || !(await isFile(file))) {
    file = path.join(OUT, "404.html");
    status = 404;
  }
  response.writeHead(status, {
    "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream",
    "Cache-Control": file.includes(`${path.sep}static${path.sep}`) ? "max-age=31536000, immutable" : "no-cache",
  });
  createReadStream(file).pipe(response);
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}${BASE}/`));
