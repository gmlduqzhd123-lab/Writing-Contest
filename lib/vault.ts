import { get, set, del, keys } from "idb-keyval";
const queue = new Map<string, Promise<any>>();
function run(key: string, fn: () => Promise<any>) {
  const next = (queue.get(key) || Promise.resolve()).then(fn, fn);
  queue.set(key, next);
  const done = () => {
    if (queue.get(key) === next) queue.delete(key);
  };
  next.then(done, done);
  return next;
}
function unlock(secret: string) {
  if (!secret) throw Error("다시 입장해 주세요.");
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}
export function saveLocal(key: string, value: any, secret: string) {
  return run(key, async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(key) },
      await unlock(secret),
      new TextEncoder().encode(JSON.stringify(value)),
    );
    await set(key, { iv, cipher, until: Date.now() + 7 * 86400000 });
  });
}
export function dropLocal(key: string) {
  return run(key, () => del(key));
}
export async function readLocal(key: string, secret: string) {
  const item = await run(key, () => get(key));
  if (!item) return;
  if (!item.cipher) {
    await saveLocal(key, item, secret);
    return item;
  }
  if (item.until < Date.now()) {
    await dropLocal(key);
    return;
  }
  const data = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: item.iv,
      additionalData: new TextEncoder().encode(key),
    },
    await unlock(secret),
    item.cipher,
  );
  return JSON.parse(new TextDecoder().decode(data));
}
export async function tidyLocal() {
  await Promise.allSettled([...queue.values()]);
  for (const key of await keys())
    if (typeof key === "string" && /^(writing|wf)-/.test(key)) {
      const item = await get(key);
      if (item?.until && item.until < Date.now()) await dropLocal(key);
    }
}
