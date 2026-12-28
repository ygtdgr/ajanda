/* YGT OPS Ajanda: çevrimdışı açılış ve bildirimler */
const V = "ajanda-1", HOME = self.registration.scope;
const FILES = ["./", "manifest.json", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

// Sayfa: internet varsa yenisi, yoksa ya da 3 saniyede gelmezse telefondaki kopya
async function page(e) {
  const c = await caches.open(V);
  const net = fetch(HOME, { cache: "no-cache" }).then(async r => { if (r.ok) await c.put("./", r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  const old = await c.match("./");
  if (!old) return net;
  return Promise.race([net.then(r => r.ok ? r : old), new Promise(y => setTimeout(() => y(old), 3000))]).catch(() => old);
}
self.addEventListener("fetch", e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== "GET") return;
  if (q.mode === "navigate") return e.respondWith(page(e));
  if (u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))
    e.respondWith(caches.match(q).then(r => r || fetch(q).then(async n => { if (n.ok || n.type === "opaque") await (await caches.open(V)).put(q, n.clone()); return n; })));
});

// Anahtar yalnız bu telefonda durur; bildirimin yazısını burada açarız
const kv = (m, f) => new Promise((ok, no) => {
  const q = indexedDB.open("ygt_ajanda_zil", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("kv"); q.onerror = () => no(q.error);
  q.onsuccess = () => { const t = q.result.transaction("kv", m), r = f(t.objectStore("kv")); t.oncomplete = () => { q.result.close(); ok(r && r.result); }; t.onerror = () => no(t.error); };
});
const un = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
self.addEventListener("push", e => e.waitUntil((async () => {
  let d = { t: "Hatırlatman var", b: "Görmek için dokun." };
  try {
    const a = un(e.data.json().m), k = await kv("readonly", o => o.get("key"));
    d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: a.slice(0, 12) }, k, a.slice(12))));
  } catch (_) {}
  await self.registration.showNotification(d.t, { body: d.b || "", tag: d.g || undefined, renotify: !!d.g, requireInteraction: true, icon: "icon-192.png", badge: "badge-96.png", vibrate: [250, 120, 250, 120, 400], data: { h: d.h || "gun" } });
  if (self.navigator.setAppBadge) self.navigator.setAppBadge().catch(() => {});
})()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const h = e.notification.data && e.notification.data.h || "gun";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(L => {
    const w = L.find(x => x.url.startsWith(HOME));
    if (w) { w.postMessage({ go: h }); return w.focus(); }
    return self.clients.openWindow(HOME + "#" + h);
  }));
});
// Telefon bildirim adresini kendi kendine değiştirirse uygulama açıldığında yenisi yollansın
self.addEventListener("pushsubscriptionchange", e => e.waitUntil(kv("readwrite", o => o.delete("sent"))));
