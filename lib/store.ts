import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";
import { readFile, mkdir, rename, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import {
  lessonParts,
  lessonPatch,
  divide,
  combine,
  diffParts,
  applyParts,
  type Parts,
} from "./parts";
const secret = process.env.WF_SECRET?.trim();
const local = process.env.WF_LOCAL === "1" && !process.env.VERCEL;
export function hash(v: string) {
  return createHash("sha256").update(v).digest("hex");
}
export async function password(pass: string, salt: string) {
  return ((await promisify(scrypt)(pass, salt, 48)) as Buffer).toString(
    "base64url",
  );
}
export function sign(data: any) {
  if (!secret) throw Error("서버 키가 필요합니다.");
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return (
    payload +
    "." +
    createHmac("sha256", secret).update(payload).digest("base64url")
  );
}
export function verify(t: string) {
  try {
    const obj = JSON.parse(
      Buffer.from(t.split(".")[0], "base64url").toString(),
    );
    if (
      obj.until > Date.now() &&
      timingSafeEqual(Buffer.from(sign(obj)), Buffer.from(t))
    )
      return obj;
  } catch {}
  return null;
}
async function rpc(k: string, op = "read", rev = 0, payload: any = null) {
  if (!/^[a-z]+_[A-Za-z0-9-]{4,100}$/.test(k)) throw Error("잘못된 식별자");
  if (local) {
    const dir = path.join(process.cwd(), ".data");
    const f = path.join(dir, k + ".json");
    if (op === "read" || op === "head" || op === "parts") {
      try {
        const row = JSON.parse(await readFile(f, "utf8"));
        if (op === "head") return { rev: row.rev };
        if (row.parts)
          return {
            rev: row.rev,
            patch: row.rev === rev ? {} : row.parts,
            full: row.rev !== rev,
          };
        return row;
      } catch (e: any) {
        if (e.code === "ENOENT") return { rev: 0 };
        throw e;
      }
    }
    await mkdir(dir, { recursive: true });
    if (op === "delete") await rm(f, { force: true });
    else {
      const tmp = f + randomBytes(5).toString("hex");
      if (op === "commit") {
        let last: any = { rev: 0 };
        try {
          last = JSON.parse(await readFile(f, "utf8"));
        } catch (e: any) {
          if (e.code !== "ENOENT") throw e;
        }
        if (last.rev !== rev) return { ok: false };
        await writeFile(
          tmp,
          JSON.stringify({
            rev: rev + 1,
            parts: applyParts(last.parts || {}, payload),
          }),
        );
      } else
        await writeFile(tmp, JSON.stringify({ rev: rev + 1, value: payload }));
      // Windows readers briefly hold the old file. Never remove a live file before a successful replace.
      for (let attempt = 0; ; attempt++) {
        try {
          await rename(tmp, f);
          break;
        } catch (error: any) {
          if (
            attempt >= 12 ||
            !["EPERM", "EACCES", "EBUSY"].includes(error.code)
          ) {
            await rm(tmp, { force: true }).catch(() => {});
            throw error;
          }
          await new Promise((ok) =>
            setTimeout(ok, 10 * (attempt + 1) + Math.random() * 10),
          );
        }
      }
    }
    return { ok: true };
  }
  if (!secret) throw Error("서버 연결 설정을 확인해 주세요.");
  const media = k.startsWith("image_") && !!process.env.WF_MEDIA_URL;
  // Keep existing login sessions and local drafts valid when moving data.
  const dedicated = !!(
    process.env.WF_DATA_URL ||
    process.env.WF_DATA_PUBLISH ||
    process.env.WF_DATA_SECRET
  );
  const endpoint = media
    ? process.env.WF_MEDIA_URL
    : dedicated
      ? process.env.WF_DATA_URL
      : process.env.WF_URL;
  const publish = media
    ? process.env.WF_MEDIA_PUBLISH
    : dedicated
      ? process.env.WF_DATA_PUBLISH
      : process.env.WF_PUBLISH;
  const access = media
    ? process.env.WF_MEDIA_SECRET
    : dedicated
      ? process.env.WF_DATA_SECRET
      : secret;
  if (!endpoint || !publish || !access)
    throw Error("저장소 연결 설정이 필요합니다.");
  const res = await fetch(endpoint.trim() + "/rest/v1/rpc/wf_store", {
    method: "POST",
    headers: {
      apikey: publish.trim(),
      "x-wf-key": access.trim(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ k, op, rev, payload }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("저장소 응답 오류 " + res.status);
  return await res.json();
}
const queues = new Map<string, Promise<any>>();
const cache = new Map<string, { rev: number; parts: Parts }>();
function remember(k, rev, parts) {
  if ((cache.get(k)?.rev || 0) > rev) return;
  if (cache.size >= 12) cache.delete(cache.keys().next().value!);
  cache.set(k, { rev, parts });
}
export async function snapshot(k: string, readOnly = false, cid = "") {
  if (!k.startsWith("class_")) return rpc(k);
  const old = cache.get(k);
  const row = await rpc(k, "parts", old?.rev || 0);
  if (!row.patch) {
    cache.delete(k);
    return { ...row, parts: {} };
  }
  const parts = applyParts(row.full ? {} : old?.parts || {}, row.patch);
  remember(k, row.rev, parts);
  const subset = cid ? lessonParts(parts, cid) : undefined;
  const room = combine(subset || parts);
  return {
    rev: row.rev,
    parts,
    subset,
    value: readOnly ? room : structuredClone(room),
  };
}
export async function get(k: string) {
  return (await snapshot(k)).value;
}
const heads = new Map<string, { at: number; req: Promise<number> }>();
export function revision(k: string) {
  const old = heads.get(k);
  if (old && Date.now() - old.at < 1900) return old.req;
  if (heads.size >= 100) heads.clear();
  const req = rpc(k, "head").then((v) => Number(v.rev));
  heads.set(k, { at: Date.now(), req });
  return req;
}
export function change<T>(k: string, fn: (v: any) => T, cid = "") {
  const go = async () => {
    for (let i = 0; i < 35; i++) {
      const { rev, value, parts, subset } = await snapshot(k, false, cid);
      const next = fn(value);
      const delta = subset ? lessonPatch(subset, next, cid) : undefined;
      const now = delta
        ? applyParts(parts, delta)
        : parts && next != null
          ? divide(next)
          : undefined;
      const patch = delta ?? (now ? diffParts(parts, now) : next);
      const result = delta ? (combine(now!) as T) : next;
      if (now && Object.keys(patch as Parts).length === 0) return result;
      if (
        (
          await rpc(
            k,
            next == null ? "delete" : now ? "commit" : "write",
            rev,
            patch,
          )
        ).ok
      ) {
        if (now) remember(k, rev + 1, now);
        else cache.delete(k);
        heads.delete(k);
        return result;
      }
      await new Promise((r) =>
        setTimeout(r, Math.random() * Math.min(500, 30 * (1 + i))),
      );
    }
    throw Error("동시 저장 중입니다. 다시 시도하세요.");
  };
  const task = (queues.get(k) || Promise.resolve()).then(go, go);
  queues.set(k, task);
  const clear = () => {
    if (queues.get(k) === task) queues.delete(k);
  };
  task.then(clear, clear);
  return task as Promise<T>;
}

export function recoveryKey(code: string, who: string) {
  if (!secret) throw Error("서버 설정을 확인하세요.");
  return createHmac("sha256", secret)
    .update("wf-draft-v1/" + code + "/" + who)
    .digest("base64");
}
