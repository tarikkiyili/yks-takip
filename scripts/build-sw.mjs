// Çevrimdışı kullanım için bütün dosyaları listeleyen sw.js üretir. Statik derlemede "out",
// sunuculu derlemede ".next" ve "public" klasörlerini okur.
import { createHash } from "node:crypto";
import { readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const STATIC = process.env.STATIC_EXPORT === "1";
const OUT = path.resolve(STATIC ? "out" : "public");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

if (STATIC) {
// Next.js, Windows'ta ön yükleme dosyalarını "__next.a/b.txt" diye yazıp "__next.a.b.txt" diye ister.
for (const entry of await readdir(OUT, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const parts = path.relative(OUT, path.join(entry.parentPath, entry.name)).split(path.sep);
  const start = parts.findIndex((part) => part.startsWith("__next."));
  if (start < 0 || start === parts.length - 1) continue;
  await rename(path.join(OUT, ...parts), path.join(OUT, ...parts.slice(0, start), parts.slice(start).join(".")));
}
for (const entry of await readdir(OUT, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory() && entry.name.startsWith("__next.")) await rm(path.join(entry.parentPath, entry.name), { recursive: true });
}

}

const list = async (root) => (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));

const files = (await list(OUT))
  .filter((file) => !/(^|\/)(sw\.js|\.nojekyll)$/.test(file) && !/^_not-found|\.map$/.test(file))
  .sort();

const hash = createHash("sha256");
for (const file of files) hash.update(file).update(await readFile(path.join(OUT, file)));
if (!STATIC) {
  for (const file of await list(".next/static")) {
    if (/\.map$/.test(file)) continue;
    files.push(`_next/static/${file}`);
    hash.update(file);
  }
  // Sayfalar derlemede hazırlanır; giriş ve paylaşım sayfaları internet ister.
  const APP = path.resolve(".next/server/app");
  for (const file of await list(APP)) {
    if (!file.endsWith(".html") || /^(_|paylas|sign-)/.test(file)) continue;
    hash.update(file).update(await readFile(path.join(APP, file)));
    files.push(file === "index.html" ? file : file.replace(/[.]html$/, "/index.html"));
  }
  files.push("manifest.webmanifest");
}
const version = hash.digest("hex").slice(0, 12);
const urls = files.map((file) => `${BASE}/${file.replace(/(^|\/)index\.html$/, "$1")}`);

const worker = `const CACHE = "yks-takip-${version}";
const BASE = ${JSON.stringify(BASE)};
const FILES = ${JSON.stringify(urls)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(FILES.map((url) => (url.includes("/_next/static/") ? url : new Request(url, { cache: "no-cache" })))),
    ),
  );
});

// Yeni sürüm, açık sekmeler kapanınca devreye girer; açık sayfanın dosyaları altından çekilmez.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("yks-takip-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(BASE + "/") || url.pathname.startsWith(BASE + "/api/")) return;
  // Sunuculu sürümde sayfa verisi, sayfayla aynı adresten istenir; önbellekteki HTML onun yerine geçmez.
  if (request.headers.has("rsc")) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const page = request.mode === "navigate" && !/[.][^/]+$|[/]$/.test(url.pathname) ? url.pathname + "/" : url.pathname;
      const cached = await cache.match(page, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(request);
      } catch (error) {
        const fallback = request.mode === "navigate" && (await cache.match(BASE + "/404.html"));
        if (fallback) return fallback;
        throw error;
      }
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow(BASE + "/calisma-gunlugu/"))),
  );
});
`;

await writeFile(path.join(OUT, "sw.js"), worker);
if (STATIC) await writeFile(path.join(OUT, ".nojekyll"), "");
console.log(`sw.js hazır: ${files.length} dosya, sürüm ${version}`);
