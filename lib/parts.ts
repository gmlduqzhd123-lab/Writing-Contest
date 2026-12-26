// Each row is versioned independently. Arrays retain submission order.
export type Parts = Record<string, any>;
export function divide(room: any): Parts {
  const { contests, roster, journals, books, ...meta } = room;
  const m: Parts = {
    room: {
      ...meta,
      contests: contests.map((x) => x.id),
      roster: roster.map((x) => x.id),
    },
  };
  for (const [sid, rows] of Object.entries(journals || {}))
    for (const j of rows as any[]) m["journal:" + sid + ":" + j.key] = j;
  for (const [sid, shelf] of Object.entries(books || {}))
    m["book:" + sid] = shelf;
  roster.forEach((x) => (m["s:" + x.id] = x));
  for (const {
    works,
    reviews,
    checkpoint,
    receipts,
    earlier,
    scratch,
    ...c
  } of contests) {
    const p = c.id + ":";
    if (checkpoint) m[p + "backup"] = checkpoint;
    if (receipts)
      for (const [id, w] of Object.entries(receipts))
        m[p + "receipt:" + id] = w;
    const notes = Object.keys(scratch || {});
    if (scratch) for (const k of notes) m[p + "scratch:" + k] = scratch[k];
    earlier?.forEach((point, i) => (m[p + "older:" + i] = point));
    m[p + "c"] = {
      ...c,
      ...(receipts ? { receiptKeys: Object.keys(receipts) } : {}),
      ...(earlier ? { olderCount: earlier.length } : {}),
      ...(scratch ? { scratchKeys: notes } : {}),
      works: works.map((x) => x.id),
    };
    works.forEach((w) => (m[p + "w:" + w.id] = w));
    reviews.forEach(
      (v) =>
        (m[
          p +
            "r:" +
            (v.work || v.ref) +
            ":" +
            v.by +
            (v.roundLabel ? ":" + v.roundLabel : "")
        ] = v),
    );
  }
  return m;
}
export function combine(m: Parts) {
  const { contests, roster, ...meta } = m.room;
  const journals: Parts = {},
    books: Parts = {};
  for (const [k, val] of Object.entries(m)) {
    if (k.startsWith("journal:")) (journals[k.split(":")[1]] ??= []).push(val);
    if (k.startsWith("book:")) books[k.split(":")[1]] = val;
  }
  for (const rows of Object.values(journals)) rows.sort((a, b) => b.at - a.at);
  const reviews: Parts = {};
  for (const [key, v] of Object.entries(m))
    if (key.includes(":r:")) (reviews[key.split(":")[0]] ??= []).push(v);
  return {
    ...meta,
    ...(Object.keys(journals).length ? { journals } : {}),
    ...(Object.keys(books).length ? { books } : {}),
    roster: roster.map((id) => m["s:" + id]),
    contests: contests.map((id) => {
      const p = id + ":",
        { receiptKeys, olderCount, scratchKeys, ...c } = m[p + "c"];
      return {
        ...c,
        checkpoint: m[p + "backup"],
        ...(receiptKeys
          ? {
              receipts: Object.fromEntries(
                receiptKeys.map((id) => [id, m[p + "receipt:" + id]]),
              ),
            }
          : {}),
        ...(olderCount !== undefined
          ? {
              earlier: Array.from(
                { length: olderCount },
                (_, i) => m[p + "older:" + i],
              ),
            }
          : {}),
        ...(scratchKeys
          ? {
              scratch: Object.fromEntries(
                scratchKeys.map((k) => [k, m[p + "scratch:" + k]]),
              ),
            }
          : {}),
        works: c.works.map((k) => m[p + "w:" + k]),
        reviews: reviews[id] || [],
      };
    }),
  };
}
export function diffParts(prev: Parts, now: Parts) {
  const patch: Parts = {};
  for (const k in prev) if (!(k in now)) patch[k] = null;
  for (const k in now)
    if (!(k in prev) || JSON.stringify(now[k]) !== JSON.stringify(prev[k]))
      patch[k] = now[k];
  return patch;
}
export function applyParts(prev: Parts, patch: Parts) {
  const next = { ...prev };
  for (const [key, value] of Object.entries(patch))
    if (value === null) delete next[key];
    else next[key] = value;
  return next;
}

// Project one lesson and the roster, retaining the original room index on commit.
export function lessonParts(parts: Parts, cid: string) {
  if (!parts.room?.contests?.includes(cid)) return;
  const subset: Parts = { room: { ...parts.room, contests: [cid] } };
  for (const key of Object.keys(parts)) {
    if (key.startsWith("s:") || key.startsWith(cid + ":"))
      subset[key] = parts[key];
  }
  return subset;
}
export function lessonPatch(before: Parts, room: any, cid: string) {
  if (room.contests.length !== 1 || room.contests[0].id !== cid)
    throw Error("대회 범위를 다시 확인해 주세요.");
  const normalized = divide(combine(before));
  const patch = diffParts(normalized, divide(room));
  if ("room" in patch) throw Error("학급 설정은 별도로 변경하세요.");
  return patch;
}
