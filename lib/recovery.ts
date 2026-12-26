import { hash, change, get } from "./store";
import { check, uid } from "./engine";
import type { Room, Work } from "./model";
export const locationFor = (r: Room, which: string) =>
  "example_" + hash(which + "/" + r.owner + "/" + r.code);
export const slots = ["period", "rescue", "history"];
const inProgress = new Map<string, number>();
export function forget(key: string) {
  inProgress.delete(key);
}
export function receipt(r: Room, b: any, id: string) {
  if (!["submit", "scan", "paperState"].includes(b.action)) return;
  const c = r.contests.find((x) => x.id === b.cid),
    w = c?.works.find((x) =>
      b.action === "paperState"
        ? x.id === b.work
        : x.author === (b.action === "scan" ? b.sid : id),
    );
  if (!c || !w?.submitted) return;
  const { recovered, versions, drafts, ...saved } = w;
  (c.receipts ??= {})[w.id] = structuredClone(saved);
}
export function photos(w: Work) {
  return [
    w.picture,
    ...(w.photos || []),
    ...(w.paperPhotos || []),
    ...(w.recovered?.images || []),
  ].filter(Boolean);
}
export function point(room: Room) {
  return { ...room, exhibits: {}, savedOn: Date.now() };
}
export async function periodic(room: Room, key: string, force = false) {
  const now = Date.now();
  if (
    !force &&
    ((inProgress.get(key) || 0) > now ||
      !room.contests.some((x) => x.stage && !x.stored))
  )
    return;
  if (inProgress.size >= 256) inProgress.clear();
  inProgress.set(key, now + 300000);
  const k = locationFor(room, "period");
  try {
    const old = await get(k);
    if (!force && old?.savedOn > now - 300000) {
      inProgress.set(key, old.savedOn + 300000);
      return;
    }
    await change(k, (v) => (v?.savedOn >= now ? v : point(room)));
  } catch (e) {
    inProgress.delete(key);
    if (force) throw e;
  }
}
export function signature(room: Room) {
  const copy = {
    ...room,
    roster: room.roster.map(({ seen, saving, ...rest }) => rest),
  };
  // A fresh JSONB read and an incremental cache update may enumerate fields
  // differently. Reviews are stored as keyed rows, other arrays retain order.
  const ordered = (_key: string, value: any) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return value;
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, value[k]]),
    );
  };
  return hash(
    JSON.stringify(
      {
        ...copy,
        contests: copy.contests.map((c) => ({
          ...c,
          reviews: c.reviews.map((row) => JSON.stringify(row, ordered)).sort(),
        })),
      },
      ordered,
    ),
  );
}
export function entries(src: Room, dest: Room, submitted: boolean) {
  return src.contests.flatMap((c) =>
    (submitted ? Object.values(c.receipts || {}) : c.works).map((w) => {
      const target = dest.contests.find((x) => x.id === c.id),
        now = target?.works.find((x) => x.author === w.author);
      return {
        cid: c.id,
        course: c.name,
        sid: w.author,
        work: w.id,
        student: src.roster.find((s) => s.id === w.author)?.name,
        title: w.title,
        before: now?.revision || now?.body || "",
        body: w.revision || w.body,
        photos: photos(w).length,
        at: w.activity,
        allowed:
          !!target &&
          !!dest.roster.find((x) => x.id === w.author) &&
          (!now || now.id === w.id),
        copyOnly: !!(now?.approved || target?.stored || target?.stage !== 1),
      };
    }),
  );
}
export function restoreOne(room: Room, src: Room, b: any) {
  const from = src.contests.find((x) => x.id === b.target);
  const w =
    b.slot === "receipt"
      ? from?.receipts?.[b.work]
      : from?.works.find((w) => w.id === b.work);
  const c = room.contests.find((x) => x.id === b.target);
  check(
    c && w && w.author === b.sid && room.roster.some((x) => x.id === w.author),
    "복원할 학생과 작품을 확인하세요.",
  );
  const now = c.works.find((x) => x.author === w.author);
  check(!now || now.id === w.id);
  check(
    photos(w).every((k) => room.uploads?.includes(k)),
    "사진 파일을 확인하세요.",
  );
  if (now?.approved || c.stage !== 1 || c.stored) {
    check(now, "글쓰기 단계에서 복원할 수 있어요.");
    now.recovered = {
      title: w.title,
      body: w.revision || w.body,
      images: photos(w),
      at: Date.now(),
    };
  } else {
    const copy: Work = {
      ...structuredClone(w),
      approved: false,
      finalStamp: undefined,
      finalAt: undefined,
      proof: undefined,
      version: (now?.version || 0) + 1,
      activity: Date.now(),
    };
    if (now) c.works[c.works.indexOf(now)] = copy;
    else c.works.push(copy);
  }
  c.log.unshift(new Date().toISOString() + " 개별 복원 " + w.id);
  return room;
}
export function restoreAll(v: Room, snap: Room) {
  check(snap.owner === v.owner && snap.code === v.code);
  const room = {
    ...snap,
    exhibits: {},
    publicationLog: v.publicationLog,
    archived: v.archived,
    expires: v.expires,
    mediaBytes: v.mediaBytes,
    uploadTimes: v.uploadTimes,
    roster: snap.roster.map((st) => {
      const active = v.roster.find((x) => x.id === st.id);
      return {
        ...st,
        pin: active?.pin || st.pin,
        session: uid(),
        seen: 0,
        saving: false,
        logoutAt: undefined,
        editor: !!active?.editor,
        consent: active?.consent === true,
      };
    }),
    uploads: Array.from(
      new Set([...(snap.uploads || []), ...(v.uploads || [])]),
    ),
  };
  for (const c of room.contests)
    for (const w of c.works) {
      delete w.finalStamp;
      delete w.finalAt;
    }
  return room;
}
export async function aggregate(
  room: Room,
  samples: { at: number; failed: boolean; ms: number; write: boolean }[],
) {
  if (!samples.length) return;
  await change(locationFor(room, "history"), (old) => {
    const list = old || {};
    for (const x of samples) {
      const date = new Date(x.at + 32400000).toISOString().slice(0, 10);
      const d = (list[date] ??= {
        count: 0,
        writes: 0,
        errors: 0,
        ms: 0,
        peak: 0,
      });
      d.count++;
      d.writes += +x.write;
      d.errors += +x.failed;
      d.ms += x.ms;
      d.peak = Math.max(d.peak, x.ms);
    }
    return Object.fromEntries(
      Object.keys(list)
        .sort()
        .slice(-90)
        .map((k) => [k, list[k]]),
    );
  });
}
