import { team, clearTeam } from "../../lib/team";
import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { divide, diffParts, type Parts } from "../../lib/parts";
import {
  recoveryKey,
  change,
  get,
  hash,
  password,
  sign,
  verify,
  revision,
  snapshot,
} from "../../lib/store";
import {
  uid,
  check,
  clean,
  roster,
  mutate,
  view,
  demo,
  spec,
  showcase,
} from "../../lib/engine";
import { lateOpen } from "../../lib/model";
import type { Room } from "../../lib/model";
import { z } from "zod";
import sharp from "sharp";
import {
  locationFor,
  slots,
  periodic,
  point,
  forget,
  aggregate,
  signature,
  entries,
  restoreOne,
  restoreAll,
  receipt,
  photos,
} from "../../lib/recovery";
const pendingStats = new Map<
  string,
  { ms: number; failed: boolean; write: boolean; at: number }[]
>();
async function flushMetrics(key: string, room: Room, force = false) {
  const list = pendingStats.get(key);
  if (!list || (!force && list.length < 32)) return;
  pendingStats.delete(key);
  try {
    await aggregate(room, list);
  } catch {
    pendingStats.set(
      key,
      [...list, ...(pendingStats.get(key) || [])].slice(-250),
    );
  }
}

function launch(r: Room) {
  for (const c of r.contests)
    if (
      !c.suspended &&
      c.stage === 0 &&
      c.start &&
      Date.parse(c.start) <= Date.now()
    ) {
      c.stage = 1;
      c.end = Date.parse(c.start) + c.minutes * 60000;
      c.start = "";
      c.log.unshift("예약 시작");
    }
  return r;
}
const backupKey = (r: Room) => "example_" + hash(r.owner + r.code);

export const runtime = "nodejs";
export const maxDuration = 60;
const cookie = "wf_user";
const limits = new Map<string, { count: number; until: number }>();
const autoKey = (r: Room) =>
  "example_" + hash("daily/" + r.owner + "/" + r.code);
const samples = new Map<
  string,
  { ms: number; failed: boolean; write: boolean; at: number }[]
>();
function respond(data: any, status = 200, session?: any) {
  const r = NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
  if (session === null) r.cookies.delete(cookie);
  if (session)
    r.cookies.set(cookie, sign({ ...session, until: Date.now() + 43200000 }), {
      httpOnly: true,
      sameSite: "lax",
      secure: !!process.env.VERCEL,
      maxAge: 43200,
      path: "/",
    });
  return r;
}
function allow(r: Room, s: any) {
  check(
    r &&
      (!s.room
        ? r.owner === s.teacher
        : r.code === s.room &&
          r.roster.some(
            (x) =>
              x.id === s.id &&
              hash(x.pin) === s.proof &&
              (!x.logoutAt || Date.now() < x.logoutAt) &&
              !x.absent &&
              !r.archived &&
              (x.session || "") === (s.device || ""),
          )),
    "입장 권한이 없습니다.",
  );
  if (s.room)
    check(
      !r.expires ||
        new Date(r.expires + "T23:59:59+09:00").getTime() > Date.now(),
      "입장 기간이 끝났습니다.",
    );
}
async function account(id: string) {
  const user = await get("account_" + id);
  check(user, "다시 로그인해 주세요.");
  return { teacher: true, name: user.name, rooms: user.rooms };
}
const keyOf = (code: string) => "class_" + code;
const lastSeen = new Map<
  string,
  { tag: string; now: Parts; rev: number; focus: string }
>();
// The event contains only a revision number. Every content request checks the current session.
export async function GET(req: NextRequest) {
  const s = verify(req.cookies.get(cookie)?.value || "");
  const code = s?.room || req.nextUrl.searchParams.get("watch");
  if (!s || !/^[A-Z0-9]{6}$/.test(code || ""))
    return new Response(null, { status: 403 });
  const key = keyOf(code);
  let rev: number;
  try {
    const start = await snapshot(key, true);
    allow(start.value, s);
    rev = start.rev;
  } catch {
    return new Response(null, { status: 403 });
  }
  let stopped = false;
  return new Response(
    new ReadableStream({
      async start(ctrl) {
        const push = () =>
          ctrl.enqueue(new TextEncoder().encode("data: " + rev + "\n\n"));
        try {
          push();
          for (let i = 0; i < 7 && !stopped && !req.signal.aborted; i++) {
            await new Promise((ok) => setTimeout(ok, 4000));
            if (stopped || req.signal.aborted) break;
            const n = await revision(key);
            if (n !== rev) {
              rev = n;
              push();
            }
          }
        } catch {
        } finally {
          if (!stopped) ctrl.close();
        }
      },
      cancel() {
        stopped = true;
      },
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "private, no-store, no-transform",
      },
    },
  );
}
export async function POST(req: NextRequest) {
  const start = Date.now();
  let scope = "",
    write = false;
  function reply(data: any, status = 200, session?: any) {
    if (scope) {
      const list = samples.get(scope) || [];
      if (samples.size >= 80 && !samples.has(scope))
        samples.delete(samples.keys().next().value!);
      if (pendingStats.size >= 256 && !pendingStats.has(scope))
        pendingStats.delete(pendingStats.keys().next().value!);
      pendingStats.set(scope, [
        ...(pendingStats.get(scope) || []).slice(-249),
        { ms: Date.now() - start, failed: status >= 400, write, at: start },
      ]);
      samples.set(scope, [
        ...list.slice(-99),
        {
          ms: Date.now() - start,
          failed: status >= 400,
          write,
          at: Date.now(),
        },
      ]);
    }
    return respond(data, status, session);
  }
  try {
    const origin = req.headers.get("origin");
    check(!origin || new URL(origin).host === req.headers.get("host"));
    check(
      req.headers.get("content-type")?.startsWith("application/json") &&
        Number(req.headers.get("content-length") || 0) < 3800000,
    );
    const b = await req.json(),
      a = b.action;
    const s = verify(req.cookies.get(cookie)?.value || "");
    if (a === "logout") {
      if (b.actor && s && b.actor !== (s.teacher ? "teacher" : s.id))
        return reply({});
      if (s?.room && s.id && s.device)
        await change(keyOf(s.room), (v: Room) => {
          const st = v?.roster.find(
            (x) => x.id === s.id && x.session === s.device,
          );
          check(st);
          st.leftAt = Date.now();
          st.seen = 0;
          st.saving = false;
          st.session = uid();
          return v;
        }).catch(() => undefined);
      return reply({}, 200, null);
    }
    if (a === "eraseAccount" && s?.teacher) {
      await change("account_" + s.teacher, (v) => {
        check(v && !v.rooms.length, "모든 학급을 먼저 삭제하세요.");
        return null;
      });
      return reply({}, 200, null);
    }
    if (a === "health")
      return reply({
        ok: !(await get("example_health")),
        local: process.env.WF_LOCAL === "1" && !process.env.VERCEL,
        version:
          process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ||
          process.env.WF_BUILD ||
          "local",
      });
    if (a === "exhibition") {
      check(/^[A-Z0-9]{6}$/.test(b.code) && /^[a-f0-9]{48}$/.test(b.token));
      const room = await get(keyOf(b.code));
      const item = room && showcase(room, "", b.token)[0];
      check(item, "전시가 종료되었습니다.");
      return reply({ item });
    }
    if (a === "session" && !s) return reply({});
    if (["login", "signup", "join", "demo", "google"].includes(a)) {
      const ip = req.headers.get("x-real-ip") || "local";
      const key =
        ip + a + (a === "join" ? ":" + clean(b.code, 6).toUpperCase() : "");
      if (limits.size > 4096)
        for (const [k, x] of limits) if (x.until < Date.now()) limits.delete(k);
      check(
        limits.size < 8192 || limits.has(key),
        "잠시 후 다시 시도해 주세요.",
      );
      if (a === "join") {
        const failures = limits.get("bad:" + ip);
        check(
          !failures || failures.until < Date.now() || failures.count < 100,
          "입장번호를 확인하고 잠시 후 다시 시도해 주세요.",
        );
      }
      let item = limits.get(key);
      if (!item || item.until < Date.now()) {
        item = { count: 0, until: Date.now() + 60000 };
        limits.set(key, item);
      }
      check(
        ++item.count <= (a === "join" ? 130 : 15),
        "잠시 후 다시 시도해 주세요.",
      );
    }
    if (a === "join") {
      const code = clean(b.code, 10).toUpperCase();
      check(/^[A-Z0-9]{6}$/.test(code), "참가 코드 6자리를 확인하세요.");
      const r: Room = await get("class_" + code);
      const st = r?.roster.find((x) => x.pin === clean(b.pin, 8));
      if (!st) {
        const k = "bad:" + (req.headers.get("x-real-ip") || "local"),
          old = limits.get(k);
        limits.set(
          k,
          old && old.until > Date.now()
            ? { ...old, count: old.count + 1 }
            : { count: 1, until: Date.now() + 60000 },
        );
      }
      check(st, "참가 코드와 개인 입장번호를 확인하세요.");
      const device = uid();
      const token = { room: r.code, id: st.id, proof: hash(st.pin), device };
      const updated = await change(keyOf(code), (room: Room) => {
        const pupil = room.roster.find((x) => x.id === st.id);
        check(
          pupil && pupil.pin === st.pin && !pupil.absent && !room.archived,
          "입장 상태를 확인하세요.",
        );
        pupil.session = device;
        delete pupil.logoutAt;
        delete pupil.leftAt;
        pupil.saving = false;
        pupil.device = /iPad|iPhone|Mobile|Android/.test(
          req.headers.get("user-agent") || "",
        )
          ? "모바일·태블릿"
          : "PC";
        pupil.seen = Date.now();
        allow(room, token);
        return room;
      });
      return reply(
        {
          room: view(updated, st.id),
          student: st.id,
          vault: recoveryKey(code, st.id),
        },
        200,
        token,
      );
    }
    if (["signup", "login", "google", "demo"].includes(a)) {
      let name = clean(b.name, 48).toLowerCase(),
        teacher = hash("user/" + name);
      if (a === "google") {
        const profile = await (
          await fetch(
            "https://oauth2.googleapis.com/tokeninfo?id_token=" +
              encodeURIComponent(clean(b.credential, 5000)),
          )
        ).json();
        check(
          process.env.NEXT_PUBLIC_GOOGLE_ID &&
            profile.aud === process.env.NEXT_PUBLIC_GOOGLE_ID &&
            profile.email_verified === "true" &&
            +profile.exp > Date.now() / 1000,
          "구글 계정을 확인하세요.",
        );
        name = profile.email;
        teacher = hash("google/" + profile.sub);
        await change("account_" + teacher, (v) => v || { name, rooms: [] });
      } else if (a === "demo") {
        teacher = uid();
        name = "체험 선생님";
        await change("account_" + teacher, () => ({
          name,
          rooms: [],
          demo: true,
        }));
      } else {
        const pass = clean(b.pass, 120);
        check(
          name.length >= 3 && pass.length >= 8,
          "아이디 3자, 비밀번호 8자 이상 입력하세요.",
        );
        const secret = await password(pass, teacher);
        if (a === "signup")
          await change("account_" + teacher, (v) => {
            check(!v, "이미 사용 중인 아이디예요.");
            return { name, secret, rooms: [] };
          });
        else
          check(
            (await get("account_" + teacher))?.secret === secret,
            "아이디 또는 비밀번호를 확인하세요.",
          );
      }
      if (a !== "demo") return reply(await account(teacher), 200, { teacher });
      return await addRoom(
        teacher,
        { name: "별빛 작가반", count: 4, grade: "5", unit: "별", demo: true },
        { teacher },
      );
    }
    check(s, "로그인 후 다시 시도해 주세요.");
    if (b.actor)
      check(
        b.actor === (s.teacher ? "teacher" : s.id),
        "입장 정보가 바뀌었습니다.",
      );
    const teacher = s.teacher;
    if (teacher && ["addRoom", "read", "session"].includes(a))
      check(await get("account_" + teacher), "계정을 확인하세요.");
    if (a === "session" && teacher) return reply(await account(teacher));
    if (teacher && a === "addRoom") return await addRoom(teacher, b);
    const code = s.room || clean(b.code, 6);
    check(/^[A-Z0-9]{6}$/.test(code));
    const key = "class_" + code,
      id = teacher ? "teacher" : s.id;
    scope = key;
    write = !["read", "photo", "sync", "museum", "session", "stats"].includes(
      a,
    );

    if (a === "journalTexts") {
      const room: Room = await get(key);
      allow(room, s);
      check(teacher);
      const sid = z
        .string()
        .regex(/^[0-9a-f]{20}$/)
        .parse(b.sid);
      const keys = z
        .array(z.string().regex(/^[0-9a-f]{20}$/))
        .min(1)
        .max(30)
        .parse(b.keys);
      return reply({
        items: (room.journals?.[sid] || []).filter((x) => keys.includes(x.key)),
      });
    }
    if (
      ["teamInvite", "teamRead", "teamJoin", "teamNote", "teamRevoke"].includes(
        a,
      )
    ) {
      check(teacher);
      return reply(await team(await get(key), teacher, b));
    }
    if (a === "teachingFile" || a === "material") {
      const room: Room = await get(key);
      allow(room, s);
      if (a === "teachingFile") {
        check(teacher && !room.archived);
        const name = z.string().trim().min(1).max(95).parse(b.name);
        const input = z.string().max(2850000).parse(b.data);
        const head = /^data:(application\/pdf|image\/jpeg);base64,/.exec(input);
        check(head, "사진이나 PDF를 선택하세요.");
        let bytes = Buffer.from(input.slice(head[0].length), "base64");
        check(bytes.length <= 2097152, "첨부는 2MB까지 가능합니다.");
        if (head[1] === "image/jpeg")
          bytes = await sharp(bytes, { limitInputPixels: 16000000 })
            .rotate()
            .resize({ width: 1500, withoutEnlargement: true })
            .jpeg({ quality: 83 })
            .toBuffer();
        else
          check(
            bytes.subarray(0, 5).toString() === "%PDF-",
            "PDF를 다시 확인하세요.",
          );
        const file = { id: uid(), name, type: head[1] };
        await change(key, (v: Room) => {
          allow(v, s);
          check(
            (v.uploads?.length || 0) < 600,
            "학급 자료 한도에 도달했습니다.",
          );
          (v.uploads ??= []).push(file.id);
          (v.mediaBytes ??= {})[file.id] = bytes.length;
          (v.uploadTimes ??= {})[file.id] = Date.now();
          return v;
        });
        await change("image_" + file.id, () => ({
          room: code,
          teaching: true,
          type: file.type,
          data: bytes.toString("base64"),
        }));
        return reply({ file });
      }
      const ref = z
        .string()
        .regex(/^[a-f0-9]{20}$/)
        .parse(b.file);
      check(
        room.uploads?.includes(ref) &&
          (teacher ||
            room.contests.some(
              (x) =>
                x.id === b.cid &&
                !!x.stage &&
                !x.stored &&
                x.guide?.media?.some((f) => f.id === ref),
            )),
      );
      const file = await get("image_" + ref);
      check(file?.room === code && file.teaching === true);
      return reply({ type: file.type, data: file.data });
    }
    if (
      teacher &&
      ["create", "settings", "template"].includes(a) &&
      b.options?.guide?.media?.length
    ) {
      const room: Room = await get(key);
      allow(room, s);
      const refs = spec.parse(b.options).guide?.media || [];
      for (const ref of refs) {
        check(
          room.uploads?.includes(ref.id),
          "수업 자료를 다시 첨부해 주세요.",
        );
        const item = await get("image_" + ref.id);
        check(
          item?.room === code &&
            item.teaching === true &&
            item.type === ref.type,
        );
      }
    }
    if (teacher && a === "transfer") {
      const room = await get(key);
      allow(room, s);
      return await addRoom(
        teacher,
        {
          name: b.name,
          count: room.roster.length,
          grade: b.grade,
          unit: room.unit,
          names: b.names === true ? room.roster.map((s) => s.name) : [],
        },
        undefined,
        room.templates.map((t) =>
          t.guide ? { ...t, guide: { ...t.guide, media: [] } } : t,
        ),
      );
    }
    if (teacher && a === "stats") {
      const room: Room = await get(key);
      allow(room, s);
      const ms = samples.get(key) || [],
        times = ms.map((x) => x.ms).sort((a, b) => a - b);
      await flushMetrics(key, room, true);
      const [auto, period, rescue, history] = await Promise.all([
        get(autoKey(room)),
        ...slots.map((k) => get(locationFor(room, k))),
      ]);

      return reply({
        stats: {
          size: Buffer.byteLength(JSON.stringify(room)),
          media: Object.values(room.mediaBytes || {}).reduce(
            (a, b) => a + b,
            0,
          ),
          unknown: (room.uploads || []).filter((k) => !room.mediaBytes?.[k])
            .length,
          auto: auto?.autoAt,
          period: period?.savedOn,
          rescue: rescue?.savedOn,
          history,
          receipts: room.contests.reduce(
            (n, c) => n + Object.keys(c.receipts || {}).length,
            0,
          ),
          calls: ms.length,
          writes: ms.filter((x) => x.write).length,
          errors: ms.filter((x) => x.failed).length,
          p95: times[Math.ceil(times.length * 0.95) - 1] || 0,
          contests: room.contests.map((c) => ({
            name: c.name,
            bytes: Buffer.byteLength(JSON.stringify(c)),
          })),
        },
      });
    }
    if (a === "sources" && !teacher) {
      const room: Room = await get(key);
      allow(room, s);
      const dest = room.contests.find((x) => x.id === b.cid);
      check(dest?.seriesId && dest.stage === 1 && !dest.stored);
      return reply({
        sources: room.contests
          .filter(
            (x) => x.seriesId === dest.seriesId && x.lessonNo! < dest.lessonNo!,
          )
          .flatMap((x) =>
            x.works
              .filter(
                (w) =>
                  w.author === id && w.approved && !!(w.revision || w.body),
              )
              .map((w) => ({
                title: x.name + " · " + w.title,
                text: w.revision || w.body,
              })),
          ),
      });
    }
    if (a === "museum") {
      const room = await get(key);
      allow(room, s);
      return reply({ items: showcase(room, id) });
    }
    if (
      teacher &&
      [
        "backup",
        "restore",
        "autoRestore",
        "previewRestore",
        "recover",
        "savePoint",
      ].includes(a)
    ) {
      const current: Room = await get(key);
      allow(current, s);
      if (a === "savePoint") {
        await periodic(current, key, true);
        return reply({ saved: true });
      }
      if (a === "backup") {
        await change(backupKey(current), () => point(current));
        return reply({ room: view(current, "teacher") });
      }
      const slot =
        a === "autoRestore"
          ? "daily"
          : a === "restore"
            ? "manual"
            : z
                .enum(["manual", "daily", "period", "rescue", "receipt"])
                .parse(b.slot);
      const src =
        slot === "receipt"
          ? current
          : await get(
              slot === "manual"
                ? backupKey(current)
                : locationFor(current, slot),
            );
      check(
        src && src.code === code && src.owner === teacher,
        "아직 이 복원 지점이 없습니다.",
      );
      const baseline = signature(current),
        stamp = hash(baseline + slot + signature(src));
      if (a === "previewRestore")
        return reply({
          preview: {
            slot,
            stamp,
            at: src.savedOn || (slot === "daily" ? src.autoAt : 0),
            rows: entries(src, current, slot === "receipt"),
            before: [
              current.roster.length,
              current.contests.length,
              current.contests.reduce((n, c) => n + c.works.length, 0),
              current.contests.reduce((n, c) => n + c.reviews.length, 0),
            ],
            after: [
              src.roster.length,
              src.contests.length,
              src.contests.reduce((n, c) => n + c.works.length, 0),
              src.contests.reduce((n, c) => n + c.reviews.length, 0),
            ],
          },
        });
      check(b.stamp === stamp, "자료가 변경됐습니다. 다시 미리보기 해 주세요.");
      const args = { ...b, slot };
      check(b.work || slot !== "receipt");
      if (b.work) restoreOne(structuredClone(current), src, args);
      await change(locationFor(current, "rescue"), () => point(current));
      const restored = await change(key, (v: Room) => {
        allow(v, s);
        check(
          signature(v) === baseline,
          "학급에 새 기록이 있습니다. 다시 확인해 주세요.",
        );
        return b.work ? restoreOne(v, src, args) : restoreAll(v, src);
      });
      if (!b.work) await clearTeam(current);
      return reply({ room: view(restored, "teacher") });
    }
    if (teacher && a === "tidy") {
      const source: Room = await get(key);
      allow(source, s);
      const used = (room?: Room) => {
        const ids = new Set<string>();
        const visit = (c: Room["contests"][number]) => {
          for (const f of c.guide?.media || []) ids.add(f.id);
          for (const w of [...c.works, ...Object.values(c.receipts || {})])
            for (const k of photos(w)) if (k) ids.add(k);
          if (c.checkpoint) visit(c.checkpoint);
          c.earlier?.forEach(visit);
        };
        room?.contests.forEach(visit);
        room?.templates?.forEach((t) =>
          t.guide?.media?.forEach((f) => ids.add(f.id)),
        );
        for (const x of Object.values(room?.exhibits || {}))
          x.art?.forEach((k) => ids.add(k));
        return ids;
      };
      const backup = used(await get(backupKey(source)));
      for (const k of used(await get(autoKey(source)))) backup.add(k);
      for (const slot of ["period", "rescue"])
        for (const k of used(await get(locationFor(source, slot))))
          backup.add(k);
      const reserved = await change(key, (v: Room) => {
        allow(v, s);
        const keep = used(v);
        const remove = (v.uploads || [])
          .filter(
            (k) =>
              !backup.has(k) &&
              !keep.has(k) &&
              !!v.uploadTimes?.[k] &&
              v.uploadTimes[k] < Date.now() - 86400000,
          )
          .slice(0, 30);
        v.uploads = v.uploads?.filter((k) => !remove.includes(k));
        for (const k of remove) {
          delete v.uploadTimes![k];
          if (v.mediaBytes) delete v.mediaBytes[k];
        }
        return v;
      });
      const ids =
        source.uploads?.filter((x) => !reserved.uploads?.includes(x)) || [];
      for (const k of ids)
        await change("image_" + k, (img) => {
          check(!img || img.room === code);
          return null;
        });
      return reply({ room: view(reserved, "teacher"), removed: ids.length });
    }
    if (a === "delete" && teacher) {
      const room: Room = await get(key);
      allow(room, s);
      await clearTeam(room);
      const images = new Set([
        ...(room.uploads || []),
        ...room.contests
          .flatMap((c) => c.works.map((w) => w.picture))
          .filter(Boolean),
      ]);
      for (const image of images)
        await change("image_" + image, (v) => {
          check(!v || v.room === code);
          return null;
        });
      if (await get(autoKey(room))) await change(autoKey(room), () => null);
      forget(key);
      pendingStats.delete(key);
      await Promise.all(
        slots.map(async (which) => {
          const k = locationFor(room, which);
          if (await get(k)) await change(k, () => null);
        }),
      );
      samples.delete(key);
      scope = "";
      if (await get(backupKey(room))) await change(backupKey(room), () => null);
      await change(key, (r) => {
        allow(r, s);
        return null;
      });
      await change("account_" + teacher, (x) => ({
        ...x,
        rooms: x.rooms.filter((t) => t.code !== code),
      }));
      return reply(await account(teacher));
    }
    const display = (r: Room) => ({
      room: view(r, id, "", !!teacher && b.library === true),
      student: s.id,
      vault: recoveryKey(code, teacher || id),
    });
    const focus =
      typeof b.focus === "string" && /^[0-9a-f]{20}$/.test(b.focus)
        ? b.focus
        : "";
    const packet = (room: Room, rev = 0) => {
      const safe = view(room, id, focus, !!teacher && b.library === true);
      const now = divide(safe),
        tag = hash(JSON.stringify(now)),
        cacheKey = key + ":" + id + ":" + room.owner + ":" + (s.device || "");
      const prev = lastSeen.get(cacheKey);
      if (lastSeen.size > 42) lastSeen.clear();
      lastSeen.set(cacheKey, { tag, now, rev, focus });
      return reply(
        prev && b.tag === prev.tag
          ? { tag, rev, patch: diffParts(prev.now, now) }
          : { tag, rev, room: safe, student: s.id },
      );
    };
    if (a === "sync") {
      let { rev, value: v } = await snapshot(key, true);
      allow(v, s);
      if (
        v.contests.some(
          (c) =>
            c.stage === 0 &&
            !c.suspended &&
            c.start &&
            Date.parse(c.start) <= Date.now(),
        ) ||
        (s.room &&
          (Date.now() - (v.roster.find((x) => x.id === id)?.seen || 0) >
            75000 ||
            (typeof b.saving === "boolean" &&
              !!v.roster.find((x) => x.id === id)?.saving !== b.saving)))
      ) {
        v = await change(key, (room: Room) => {
          allow(room, s);
          if (s.room) {
            const st = room.roster.find((x) => x.id === id)!;
            st.seen = Date.now();
            if (typeof b.saving === "boolean") st.saving = b.saving;
          }
          return launch(room);
        });
        rev = 0;
      }
      await Promise.all([periodic(v, key), flushMetrics(key, v)]);
      const prev = lastSeen.get(
        key + ":" + id + ":" + v.owner + ":" + (s.device || ""),
      );
      if (
        rev &&
        prev &&
        prev.rev === rev &&
        prev.focus === focus &&
        b.tag === prev.tag
      )
        return reply({ tag: b.tag, rev, patch: {} });
      return packet(v, rev);
    }
    if (["session", "read", "photo", "upload"].includes(a)) {
      let r: Room = await get(key);
      allow(r, s);
      if (
        r.contests.some(
          (c) => c.stage === 0 && c.start && Date.parse(c.start) <= Date.now(),
        )
      )
        r = await change(key, (v) => {
          allow(v, s);
          return launch(v);
        });
      const data = display(r);
      if (a === "upload") {
        check(
          (s.id || (teacher && r.roster.some((x) => x.id === b.sid))) &&
            r.contests.some(
              (c) =>
                c.id === b.cid &&
                !c.suspended &&
                (c.stage === 1 ||
                  lateOpen(c, s.id) ||
                  (teacher && c.stage >= 5 && b.art === true)),
            ),
        );
        const photo = clean(b.photo, 1250000);
        check(
          /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo),
          "사진 크기를 줄여 주세요.",
        );
        const picture = uid();
        const buf = await sharp(Buffer.from(photo.split(",")[1], "base64"), {
          limitInputPixels: 4000000,
        })
          .rotate()
          .jpeg({ quality: 83 })
          .toBuffer();
        await change(key, (v) => {
          allow(v, s);
          const imgs: string[] = v.uploads || [];
          check(imgs.length < 600, "학급 사진 한도에 도달했습니다.");
          v.uploads = [...imgs, picture];
          (v.mediaBytes ??= {})[picture] = buf.length;
          (v.uploadTimes ??= {})[picture] = Date.now();
          return v;
        });
        await change("image_" + picture, () => ({
          room: code,
          owner: s.id || b.sid,
          photo: "data:image/jpeg;base64," + buf.toString("base64"),
        }));
        return reply({ picture });
      }
      if (a === "photo") {
        const img = await get("image_" + clean(b.picture, 20));
        check(
          (teacher && r.uploads?.includes(b.picture)) ||
            (showcase(r, id) as any[]).some((w) =>
              w.art?.includes(b.picture),
            ) ||
            (s.id && img?.owner === s.id) ||
            data.room.contests.some((c) =>
              c.works.some(
                (w) =>
                  (w.picture === b.picture && w.picture) ||
                  w.photos?.includes(b.picture) ||
                  w.paperPhotos?.includes(b.picture) ||
                  w.recovered?.images.includes(b.picture),
              ),
            ),
        );

        check(img?.room === code);
        return reply({ photo: img.photo });
      }
      return reply(data);
    }
    const pictures: string[] =
      teacher && a === "exhibit"
        ? z
            .array(z.string().length(20))
            .max(5)
            .parse(b.art || [])
        : a === "scan"
          ? z.array(z.string().length(20)).min(1).max(5).parse(b.images)
          : ["draft", "submit"].includes(a)
            ? [
                clean(b.picture, 20),
                ...z
                  .array(z.string().length(20))
                  .max(4)
                  .parse(b.photos || []),
              ].filter(Boolean)
            : [];
    for (const picture of new Set(pictures)) {
      const img = await get("image_" + picture);
      check(
        img &&
          img.room === code &&
          img.owner ===
            (teacher && ["scan", "exhibit"].includes(a) ? b.sid : s.id),
      );
    }
    let savedAt = 0;
    if (
      teacher &&
      [
        ...(b.startNow === true ? ["create"] : []),
        "next",
        "finalRound",
        "archive",
        "storeContest",
        "publishBatch",
        "undo",
      ].includes(a)
    ) {
      const source: Room = await get(key);
      allow(source, s);
      if (!source.autoAt || Date.now() - source.autoAt > 86400000) {
        const copy = await change(autoKey(source), (prior) =>
          prior?.autoAt && Date.now() - prior.autoAt < 86400000
            ? prior
            : { ...source, autoAt: Date.now(), exhibits: {} },
        );
        savedAt = copy.autoAt;
      }
    }
    const r = await change(
      key,
      (v: Room) => {
        allow(v, s);
        if (savedAt) v.autoAt = savedAt;
        for (const k of pictures)
          check(v.uploads?.includes(k), "사진을 다시 첨부해 주세요.");
        if (a === "exhibit" && pictures.length)
          check(
            v.contests
              .find((c) => c.id === b.cid)
              ?.works.find((w) => w.id === b.work)?.author === b.sid,
          );
        mutate(launch(v), id, b);
        receipt(v, b, id);
        return v;
      },
      [
        "draft",
        "submit",
        "review",
        "scratch",
        "vote",
        "help",
        "ack",
        "direct",
        "notice",
        "resolve",
        "annotate",
        "verifyFix",
        "fix",
        "removeFix",
        "late",
        "scan",
        "paperState",
        "extend",
        "clock",
        "feedback",
      ].includes(a) && typeof b.cid === "string"
        ? b.cid
        : "",
    );
    if (a === "archive" && r.archived) await clearTeam(r);
    return b.tag ? packet(r) : reply(display(r));
  } catch (e: any) {
    if (e instanceof z.ZodError)
      return reply(
        { error: "입력값을 확인하세요. " + e.issues[0]?.path.join(" ") },
        400,
      );
    const msg = e?.message || "";
    return reply(
      {
        error:
          !e.code && /^[가-힣0-9]/.test(msg)
            ? msg
            : "요청을 처리하지 못했어요. 연결 상태를 확인하세요.",
      },
      400,
    );
  }
}
async function addRoom(
  teacher: string,
  b: any,
  token?: any,
  templates: Room["templates"] = [],
) {
  const name = clean(b.name, 45);
  check(name, "학급 이름을 입력하세요.");
  const count = z.number().int().min(1).max(50).parse(b.count);
  const names = Array.from({ length: count }, (_, i) =>
    clean(b.names?.[i], 32),
  );
  const code = Array.from(
    { length: 6 },
    () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
  ).join("");

  const pupils = roster(names);
  while (new Set(pupils.map((x) => x.pin)).size < count)
    pupils.forEach((x) => (x.pin = roster([""])[0].pin));
  const r: Room = {
    code,
    name,
    owner: teacher,
    grade: clean(b.grade, 12),
    unit: clean(b.unit, 12) || "별",
    roster: pupils,
    archived: false,
    contests: [],
    templates,
    favorites: [],
    expires: "",
  };
  if (token) demo(r);
  if (b.import) {
    const options = spec.parse(b.import);
    r.templates.push(options);
  }
  await change("class_" + code, (v) => {
    check(!v, "코드를 다시 발급해 주세요.");
    return r;
  });
  await change("account_" + teacher, (x) => ({
    ...x,
    rooms: [{ name, code }, ...x.rooms],
  }));
  return respond(
    { ...(await account(teacher)), room: r, vault: recoveryKey(code, teacher) },
    200,
    token,
  );
}
