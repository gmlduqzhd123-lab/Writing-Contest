import { createHash, randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import {
  allNotes,
  balanced,
  qualify,
  pending,
  reviewGroup,
  friendly,
  allocate,
  allowedReview,
  limits,
  grade,
  judging,
  methods,
  modes,
  left,
  maximum,
  stages,
  units,
  sum,
  suggestions,
  type Contest,
  type Room,
  type Work,
  type Review,
  type Student,
} from "./model";
import { preset } from "./catalog";
export const uid = () => randomBytes(10).toString("hex");
export function check(
  ok: unknown,
  msg = "허용되지 않은 요청입니다.",
): asserts ok {
  if (!ok) throw new Error(msg);
}
export const clean = (v: unknown, n = 120) =>
  z
    .string()
    .trim()
    .max(n)
    .parse(v ?? "");
const str = z.string().trim().min(1).max(180);
const num = (max = 100, min = 0) => z.number().int().min(min).max(max);
export const spec = z.object({
  name: str,
  kind: num(11),
  mode: z.enum(modes),
  minutes: num(360, 1),
  words: num(10000),
  sentences: num(500),
  rule: z.string().max(500),
  limit: num(50),
  prompts: z.array(str).min(1).max(100),
  rubric: z
    .array(
      z.object({
        label: str,
        max: num(200, 1),
        teacher: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(12),
  judging: z.enum(judging),
  count: num(50, 1),
  self: z.boolean(),
  method: z.enum(methods),
  weight: num(),
  judges: z.array(str).max(60),
  start: z
    .string()
    .max(40)
    .refine((v) => !v || Number.isFinite(Date.parse(v))),
  bonus: num(),
  reward: num(100000),
  anonymous: z.boolean(),
  blend: z.boolean().optional(),
  policy: z.enum(["자율형", "권장형", "엄격형"]).optional(),
  format: z
    .enum([
      "직접 설정",
      "간편 심사",
      "기본 심사",
      "집중 심사",
      "전원 심사",
      "예선·결선",
      "감상 중심",
    ])
    .optional(),
  approveNotes: z.boolean().optional(),
  goal: num(2500).optional(),
  purpose: z.enum(["대회", "감상 나눔", "성장"]).optional(),
  term: z.string().max(30).optional(),
  support: num(4).optional(),
  minNotes: num(10).optional(),
  qualWeight: num().optional(),
  tieRule: z.enum(["공동 진출", "교사 선택"]).optional(),
  planMinutes: num(360).optional(),
  reflectionRequired: z.boolean().optional(),
});
export function newContest(data: any) {
  const o = spec.parse(data);
  if (o.purpose === "감상 나눔" || o.purpose === "성장") {
    if (friendly(o)) {
      o.format = "감상 중심";
      o.weight = 0;
    } else o.format = "직접 설정";
    o.judging = judging[2];
    o.method = methods[0];
    o.self = false;
    o.reward = 0;
  }
  if (o.format === "예선·결선") {
    o.judging = judging[2];
    o.method = methods[0];
    o.self = false;
  }
  if (o.format === "감상 중심") {
    o.method = methods[0];
    o.weight = 0;
  }
  check(
    o.judging === judging[4] || maximum(o) > 0,
    "학생 심사 항목을 한 개 이상 선택해 주세요.",
  );
  if (o.method === "원본 합산")
    check(
      [judging[0], judging[1]].includes(o.judging),
      "원본 합산은 전원 또는 혼합 심사에서 선택해 주세요.",
    );
  if (o.judging === judging[3])
    check(o.judges.length > 0, "심사위원을 선택해 주세요.");
  o.prompts = Array.from(new Set(o.prompts));
  return {
    ...o,
    id: uid(),
    created: Date.now(),
    stage: 0,
    end: 0,
    remaining: o.minutes * 60,
    works: [],
    tasks: {},
    reviews: [],
    ranks: [],
    awards: {},
    extras: {},
    log: [],
  } as Contest;
}
export function roster(names: string[]) {
  return names.map((name, i) => ({
    id: uid(),
    pin: String(randomInt(10000000, 99999999)),
    name: clean(name, 32) || String(i + 1) + "번",
    absent: false,
  }));
}
function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
export function opening(c: Contest, r: Room) {
  check(
    c.works.some((w) => w.approved),
    "심사할 작품을 먼저 승인해 주세요.",
  );
  check(
    c.works.every((w) => !w.submitted || w.approved),
    "제출한 작품을 승인하거나 돌려주세요.",
  );
  const ids = r.roster
    .filter(
      (s) => !s.absent && c.works.some((w) => w.author === s.id && w.approved),
    )
    .map((s) => s.id);
  if (!Object.keys(c.tasks).length) c.tasks = allocate(c, ids, shuffle);
  c.tasks = balanced(c, r);
  if (c.judging !== judging[4])
    check(
      c.works
        .filter((w) => w.approved)
        .every(
          (w) =>
            w.teacherOnly ||
            (c.finalists && !c.finalists.includes(w.id)) ||
            Object.entries(c.tasks).some(
              ([id, a]) => id !== w.author && a.includes(w.id),
            ),
        ),
      "작품마다 다른 심사위원이 한 명 이상 필요해요. 부족하면 교사 단독 심사를 이용하세요.",
    );
}
const bad = /씨발|병신|꺼져|죽어|시발놈|ㅂㅅ|ㅅㅂ/;
function hashNote(v: Review) {
  return createHash("sha256")
    .update(v.by + ":" + v.work + (v.roundLabel || ""))
    .digest("hex")
    .slice(0, 20);
}
function stripped(c: Contest): Contest {
  return { ...c, checkpoint: undefined, earlier: undefined, points: undefined };
}
function backup(c: Contest, keep = 2) {
  const previous = [
    ...(c.checkpoint ? [c.checkpoint] : []),
    ...(c.earlier || []),
  ].slice(0, keep - 1);
  const at = Date.now();
  c.checkpoint = structuredClone({ ...stripped(c), savedAt: at });
  c.earlier = previous.map(stripped);
  c.savedAt = at;
}
function addLate(c: Contest, r: Room, w: Work, solo: boolean) {
  if (solo || c.stage === 3 || c.judging === judging[4]) w.teacherOnly = true;
  else {
    c.tasks = balanced(c, r);
    check(
      Object.entries(c.tasks).some(
        ([id, x]) => id !== w.author && x.includes(w.id),
      ),
      "심사자가 부족합니다. 교사 단독으로 승인해 주세요.",
    );
  }
  c.late = c.late?.filter((id) => id !== w.author);
}
export function mutate(r: Room, id: string, b: any) {
  const t = id === "teacher",
    a = b.action;
  const student = r.roster.find((s) => s.id === id);
  check(t || (student && !student.absent && !r.archived));
  if (!t && student) {
    student.seen = Date.now();
    if (a === "help") {
      student.help = clean(b.text, 160);
      return;
    }
    if (a === "goalText") {
      student.goalText = clean(b.text, 150);
      return;
    }
    if (a === "profile") {
      student.bio = clean(b.text, 120);
      return;
    }
  }
  if (t && a === "keep") {
    r.keep = num(3, 1).parse(b.value);
    for (const c of r.contests) c.earlier = c.earlier?.slice(0, r.keep - 1);
    return;
  }
  if (t && a === "phrases") {
    r.phrases = z
      .array(z.string().trim().min(1).max(300))
      .max(40)
      .parse(b.list);
    return;
  }
  if (t && a === "notice") {
    r.notice = clean(b.text, 240);
    return;
  }
  if (t && a === "logoutAll") {
    r.roster.forEach((s) => {
      s.session = uid();
      s.seen = 0;
    });
    return;
  }
  if (
    t &&
    ["direct", "resolve", "disconnect", "observe", "consent"].includes(a)
  ) {
    const s = r.roster.find((x) => x.id === b.sid);
    check(s);
    if (a === "direct") s.message = clean(b.text, 220);
    if (a === "resolve") s.help = "";
    if (a === "observe") {
      const text = clean(b.text, 1200);
      check(text, "관찰 내용을 적어 주세요.");
      const notes =
        s.observations ??
        (s.observed ? [{ text: s.observed, term: "이전 기록", at: 0 }] : []);
      s.observed = text;
      s.observations = [
        {
          at: Date.now(),
          term:
            clean(b.term, 30) ||
            r.contests.find((x) => x.id === b.cid)?.term ||
            "",
          text,
        },
        ...notes,
      ];
    }
    if (a === "consent") s.consent = !!b.value;
    if (a === "disconnect") {
      s.session = uid();
      s.seen = 0;
    }
    return;
  }
  if (t) {
    if (a === "create") {
      r.contests.unshift(newContest(b.options));
      return;
    }
    if (a === "template") {
      r.templates.unshift(spec.parse(b.options));
      return;
    }
    if (a === "favorite") {
      const v = clean(b.value, 180);
      r.favorites = r.favorites.includes(v)
        ? r.favorites.filter((x) => x !== v)
        : [v, ...r.favorites];
      return;
    }
    if (a === "archive") {
      r.archived = !r.archived;
      return;
    }
    if (a === "expires") {
      r.expires = clean(b.value, 10);
      return;
    }
    if (a === "newStudent") {
      check(r.roster.length < 50);
      let pupil = roster([b.name])[0];
      while (r.roster.some((x) => x.pin === pupil.pin))
        pupil = roster([b.name])[0];
      r.roster.push(pupil);
      return;
    }
    if (a === "roster") {
      const s = r.roster.find((x) => x.id === b.sid);
      check(s);
      if (b.op === "reset") {
        do {
          s.pin = roster([""])[0].pin;
        } while (r.roster.some((x) => x !== s && x.pin === s.pin));
        s.session = uid();
        s.seen = 0;
      } else if (b.op === "rename") s.name = clean(b.name, 32) || s.name;
      else {
        s.absent = !s.absent;
        if (s.absent) {
          s.session = uid();
          s.seen = 0;
        }
        for (const c of r.contests) if (c.stage === 2) c.tasks = balanced(c, r);
      }
      return;
    }
  }
  const c = r.contests.find((c) => c.id === b.cid);
  check(c, "대회를 찾을 수 없어요.");
  const work = c.works.find((w) => w.id === b.work);
  const mine = c.works.find((w) => w.author === id);
  const log = (s: string) => c.log.unshift(new Date().toISOString() + " " + s);
  const peer = r.roster.find((x) => x.id === b.sid);
  const late = !!c.late?.includes(id);
  if (["scan", "defer", "paperState"].includes(a))
    check(!c.suspended && !c.stored, "수업 재개 후 진행해 주세요.");
  if (t && a === "publishBatch" && c.stage >= 2) {
    const refs = z
      .array(
        z.tuple([
          str,
          str,
          z.boolean().optional(),
          z.string().optional(),
          z.string().optional(),
          z.string().optional(),
        ]),
      )
      .min(1)
      .max(2500)
      .parse(b.refs);
    const items = refs.map(([by, work, qual]) =>
      (qual ? c.preliminary : c.reviews)?.find(
        (x) => x.work === work && x.by === by,
      ),
    );
    check(
      items.every(
        (v, i) =>
          v &&
          (refs[i][3] === undefined ||
            (v.note === refs[i][3] &&
              (v.improve || "") === refs[i][4] &&
              (v.quote || "") === refs[i][5])) &&
          v.by !== "teacher" &&
          reviewGroup(c, v) === "일반" &&
          !v.invalid &&
          !v.hidden &&
          !v.report,
      ),
      "검토가 필요한 평이 포함되어 있어요. 다시 확인해 주세요.",
    );
    for (const v of items) {
      v!.approved = true;
      v!.locked = true;
    }
    log("일반 심사평 승인 " + items.length + "건");
    return;
  }
  if (t && a === "defer" && work && [2, 3].includes(c.stage)) {
    const list = c.deferred || [];
    c.deferred = list.includes(work.id)
      ? list.filter((x) => x !== work.id)
      : [...list, work.id];
    return;
  }
  if (t && a === "paperState" && work) {
    work.handoff = z.enum(["준비", "배부", "회수"]).parse(b.value);
    return;
  }
  if (t && a === "scan" && peer && c.stage === 1) {
    const w = c.works.find((w) => w.author === peer.id);
    check(
      !w?.submitted && !w?.body && !w?.picture && !w?.plan?.some(Boolean),
      "학생의 기존 원고를 먼저 확인하세요.",
    );
    const pics = z.array(z.string().length(20)).min(1).max(5).parse(b.images);
    const item = {
      title: clean(b.title) || "종이 작품",
      pen: w?.pen || "작가 " + (r.roster.indexOf(peer) + 1),
      prompt: w?.prompt || c.prompts[0],
      picture: pics[0],
      photos: pics.slice(1),
      submitted: true,
      approved: false,
      activity: Date.now(),
      version: (w?.version || 0) + 1,
    };
    if (w) Object.assign(w, item);
    else c.works.push({ ...item, id: uid(), author: peer.id, body: "" });
    return;
  }
  if (a === "scratch") {
    check(!c.suspended && !c.stored);
    const data = z
      .object({
        marks: z.array(z.number()).max(12).optional(),
        note: z.string().max(500).optional(),
        quote: z.string().max(250).optional(),
        improve: z.string().max(300).optional(),
        answers: z.array(z.string().max(1500)).max(6).optional(),
        text: z.string().max(18000).optional(),
        applied: z.array(z.string().max(30)).max(60).optional(),
      })
      .parse(b.value);
    check(
      b.work === "reflect"
        ? c.stage === 6 && mine?.approved
        : work?.approved &&
            [2, 3].includes(c.stage) &&
            (t || (c.stage === 2 && c.tasks[id]?.includes(b.work))),
    );
    if (!t && b.work !== "reflect")
      check(
        !c.reviews.some((v) => v.work === b.work && v.by === id && v.locked),
        "검토한 심사는 수정할 수 없어요.",
      );
    (c.scratch ??= {})[id + "/" + b.work] = { at: Date.now(), value: data };
    return;
  }
  if (t && a === "undo" && c.checkpoint) {
    const backups = [c.checkpoint, ...(c.earlier || [])];
    const prev = backups[b.index ?? 0];
    check(prev && typeof prev === "object" && typeof prev.stage === "number");
    const current = { ...stripped(c), savedAt: Date.now() };
    Object.keys(c).forEach((k) => delete c[k]);
    Object.assign(c, stripped(prev), {
      checkpoint: current,
      savedAt: current.savedAt,
      earlier: backups.filter((x) => x !== prev).slice(0, (r.keep || 2) - 1),
    });
    if (c.stage === 2) c.tasks = balanced(c, r);
    log("자동 백업 복원");
    return;
  }
  if (t && a === "suspend") {
    c.suspended = !c.suspended;
    if (c.suspended) {
      c.suspendedAt = Date.now();
    } else if (c.end && c.suspendedAt) c.end += Date.now() - c.suspendedAt;
    log(c.suspended ? "수업 중단" : "수업 재개");
    return;
  }
  if (t && a === "storeContest" && c.stage >= 5) {
    if (!c.stored && c.reflectionRequired)
      check(
        c.stage === 6 &&
          c.works
            .filter(
              (w) =>
                w.approved && !r.roster.find((s) => s.id === w.author)?.absent,
            )
            .every(
              (w) =>
                w.reflection?.some((a) => a.trim()) &&
                w.revision &&
                w.revision !== w.body,
            ),
        "고쳐쓰기와 되돌아보기를 먼저 완료해 주세요.",
      );
    c.stored = !c.stored;
    return;
  }
  check(!c.suspended && !c.stored, "선생님이 수업을 잠시 멈췄어요.");

  if (t && a === "extend" && peer && c.stage === 1) {
    (c.extraTime ??= {})[peer.id] =
      Math.max(
        c.extraTime?.[peer.id] || 0,
        c.end ? Math.floor((Date.now() - c.end) / 1000) : 0,
      ) + 300;
    log("개인 시간 연장");
    return;
  }
  if (
    t &&
    a === "late" &&
    peer &&
    [1, 2, 3].includes(c.stage) &&
    !c.finalists
  ) {
    check(
      !c.works.some((w) => w.author === peer.id && w.submitted),
      "이미 제출했어요.",
    );
    c.late = c.late?.includes(peer.id)
      ? c.late.filter((v) => v !== peer.id)
      : [...(c.late || []), peer.id];
    log("추가 제출 권한 변경");
    return;
  }
  if (t && a === "feature" && work?.approved && c.stage >= 2) {
    c.sharedEdits = {};
    c.selectedEdit = "";
    c.featured = c.featured === work.id ? "" : work.id;
    c.lesson = clean(b.lesson, 1600);
    return;
  }
  if (
    !t &&
    a === "collect" &&
    c.stage >= 5 &&
    mine &&
    work?.approved &&
    c.awards[work.id]
  ) {
    const line = clean(b.text, 200);
    check(line && work.body.includes(line));
    mine.quotes = mine.quotes?.includes(line)
      ? mine.quotes.filter((q) => q !== line)
      : [...(mine.quotes || []), line].slice(-30);
    return;
  }
  if (!t && a === "propose" && c.featured && c.stage >= 2) {
    (c.sharedEdits ??= {})[id] = clean(b.text, 600);
    return;
  }
  if (t && a === "chooseEdit" && c.featured) {
    c.selectedEdit = c.sharedEdits?.[b.sid] || "";
    return;
  }
  if (!t && a === "report" && c.stage >= 5 && mine) {
    const idx = allNotes(c).filter(
      (x) => x.work === mine.id && x.by !== id && allowedReview(c, x),
    );
    const item = idx.find((x) => hashNote(x) === b.ref);
    check(item);
    item.report = clean(b.reason, 200) || "확인 요청";
    item.hidden = true;
    item.locked = true;
    return;
  }
  if (
    t &&
    a === "finalRound" &&
    c.format === "예선·결선" &&
    c.stage === 2 &&
    !c.finalists
  ) {
    const { results: scores, n, selected } = qualify(c);
    if ((c.qualWeight ?? 100) < 100)
      check(
        c.works
          .filter((w) => w.approved)
          .every((w) =>
            c.reviews.some(
              (v) => v.work === w.id && v.by === "teacher" && !v.invalid,
            ),
          ),
        "예선에 교사 점수를 반영하려면 모든 작품의 교사 심사를 마쳐 주세요.",
      );
    check(
      scores.length >= 3 && scores.every((s) => s.received > 0),
      "3편 이상, 각 작품에 친구 심사가 필요해요.",
    );
    check(
      !Object.entries(c.tasks).some(([sid, keys]) =>
        keys.some(
          (key) =>
            c.works.find((w) => w.id === key)?.author !== sid &&
            !c.reviews.some(
              (x) => x.work === key && x.by === sid && !x.invalid,
            ),
        ),
      ),
      "예선 심사를 마쳐 주세요.",
    );
    let chosen = selected;
    if (c.tieRule === "교사 선택" && selected.length > n) {
      const sure = scores
        .filter((x) => x.percent > scores[n - 1].percent)
        .map((x) => x.work);
      const picks = z
        .array(str)
        .max(50)
        .parse(b.picks || []);
      check(
        new Set(picks).size === n &&
          picks.length === n &&
          picks.every((k) => selected.includes(k)) &&
          sure.every((k) => picks.includes(k)),
        "동점자 중 결선 진출작을 선택해 주세요.",
      );
      chosen = picks;
    }
    backup(c, r.keep);
    c.finalists = chosen;
    c.scratch = {};
    c.preliminary = c.reviews.map((x) => ({ ...x, roundLabel: "예선" }));
    c.reviews = [];
    c.votes = {};
    c.tasks = Object.fromEntries(
      r.roster
        .filter((s) => !s.absent)
        .map((s) => [
          s.id,
          shuffle(
            c.finalists!.filter(
              (k) => c.works.find((w) => w.id === k)?.author !== s.id,
            ),
          ),
        ]),
    );
    log("결선 시작");
    return;
  }
  if (t && a === "rebalance" && c.stage === 2) {
    c.tasks = balanced(c, r);
    log("미완료 심사 정리");
    return;
  }
  if (t && a === "extraAward" && peer && [4, 6].includes(c.stage)) {
    (c.awardsExtra ??= {})[peer.id] = clean(b.value, 40);
    return;
  }
  if (t && a === "next") {
    check(b.stage === c.stage && c.stage < 6, "현재 단계를 다시 확인하세요.");
    check(
      !(c.stage === 2 && c.format === "예선·결선" && !c.finalists),
      "결선을 먼저 시작하세요.",
    );
    check(
      !(
        [2, 3].includes(c.stage) &&
        c.works.some((w) => w.submitted && !w.approved)
      ),
      "추가 제출작을 확인하세요.",
    );
    if (c.stage === 2)
      check(
        !pending(c).missing.length,
        "진행 중인 심사를 완료하거나 미완료 제외를 선택하세요.",
      );
    if (
      c.stage === 4 ||
      (c.stage === 2 && friendly(c)) ||
      (c.stage === 3 && c.purpose === "성장")
    ) {
      const p = pending(c);
      check(!p.need.length, "승인 대기 또는 신고된 평을 먼저 검토하세요.");
      check(
        !p.gaps.length || b.allowGaps === true,
        "공개할 피드백이 부족한 작품이 있어요. 확인 후 진행하세요.",
      );
    }
    backup(c, r.keep);
    if (c.stage === 2 && friendly(c)) {
      c.ranks = [];
      c.awards = {};
      c.stage = 6;
      log("감상 나눔");
      return;
    }

    if (!c.stage) {
      c.end = Date.now() + c.remaining * 1000;
      c.start = "";
    }
    if (c.stage === 1) opening(c, r);
    if (c.stage === 3) {
      const ranks = grade(c);
      check(
        ranks.every((s) => !s.missing),
        "누락된 심사가 있습니다. 미완료 심사를 보완해 주세요.",
      );
      c.ranks = ranks;
      c.awards = c.purpose === "성장" ? {} : suggestions(c);
      if (c.purpose === "성장") {
        check(!pending(c).need.length, "승인 대기인 평을 확인하세요.");
        c.stage = 6;
        log("성장 기록");
        return;
      }
    }
    if (c.stage === 4)
      check(
        Object.values(c.awards).some(Boolean),
        "한 작품 이상 시상해 주세요.",
      );
    log(stages[++c.stage]);
    return;
  }
  if (t && a === "back") {
    check(c.stage > 0 && b.stage === c.stage);
    backup(c, r.keep);
    if (c.stage === 6 && (friendly(c) || c.purpose === "성장")) {
      c.stage = friendly(c) ? 2 : 3;
      c.ranks = [];
      return;
    }
    if (c.stage === 2) {
      check(
        !c.finalists,
        "결선 시작 전으로 돌아가려면 자동 백업을 복원하세요.",
      );
      c.end = Date.now() + c.minutes * 60000;
      c.remaining = c.minutes * 60;
    }
    if (c.stage === 4) {
      c.awards = {};
      c.ranks = [];
    }
    log("단계 변경 · " + stages[--c.stage]);
    return;
  }
  if (t && a === "settings" && c.stage < 2) {
    check(
      !Object.keys(c.tasks).length,
      "배정된 심사를 보호하기 위해 심사를 시작한 대회의 기준은 바꿀 수 없습니다.",
    );
    const o = spec.parse(newContest(b.options));
    check(
      c.works.every(
        (w) =>
          o.prompts.includes(w.prompt) &&
          (!w.extraPrompt || (o.blend && o.prompts.includes(w.extraPrompt))),
      ),
      "학생이 선택한 글감을 삭제할 수 없습니다.",
    );
    Object.assign(c, o);
    if (!c.stage) c.remaining = c.minutes * 60;
    log("대회 설정 변경");
    return;
  }
  if (t && a === "clock" && c.stage === 1) {
    if (c.end && c.end < Date.now() && c.extraTime) {
      const elapsed = Math.floor((Date.now() - c.end) / 1000);
      for (const k of Object.keys(c.extraTime))
        c.extraTime[k] = Math.max(0, c.extraTime[k] - elapsed);
    }
    c.remaining = left(c) + (b.more ? 300 : 0);
    c.end = c.end && !b.more ? 0 : Date.now() + c.remaining * 1000;
    return;
  }
  if (
    t &&
    a === "paper" &&
    c.stage === 1 &&
    [modes[2], modes[3]].includes(c.mode)
  ) {
    r.roster
      .filter((s) => !s.absent && !c.works.some((w) => w.author === s.id))
      .forEach((s, i) => {
        c.works.push({
          author: s.id,
          id: uid(),
          title: s.name + "의 종이 작품",
          body: "",
          pen: "작가 " + (c.works.length + 1),
          picture: "",
          prompt: c.prompts[i % c.prompts.length],
          submitted: true,
          approved: false,
        });
      });
    c.works.forEach((w) => {
      if (!w.body && !w.picture && w.title.endsWith("의 종이 작품"))
        w.title = "종이 작품 " + w.id.slice(-5).toUpperCase();
    });
    return;
  }
  if (t && a === "approve" && [1, 2, 3].includes(c.stage)) {
    for (const w of c.works.filter(
      (w) =>
        w.submitted && (b.all || w === work) && (!w.approved || c.stage === 1),
    )) {
      check(
        !b.refuse || !c.reviews.some((x) => x.work === w.id),
        "이미 심사가 있는 작품은 원본을 유지합니다.",
      );
      if (b.refuse) {
        check(
          !c.finalists && !c.preliminary?.some((v) => v.work === w.id),
          "예선이 끝난 작품은 반환할 수 없습니다.",
        );
        for (const k of Object.keys(c.tasks))
          c.tasks[k] = c.tasks[k].filter((id) => id !== w.id);
        for (const key of Object.keys(c.scratch || {}))
          if (key.endsWith("/" + w.id)) delete c.scratch![key];
        if (c.featured === w.id) c.featured = "";
        for (const k of Object.keys(c.votes || {}))
          if (c.votes![k] === w.id) delete c.votes![k];
      }
      w.approved = !b.refuse;
      if (c.stage > 1 && w.approved) addLate(c, r, w, !!b.teacherOnly);
      w.submitted = !b.refuse;
    }
    return;
  }
  if (!t && ["draft", "submit"].includes(a)) {
    check(
      (c.stage === 1 || (late && [2, 3].includes(c.stage))) && !mine?.submitted,
      "이미 제출했거나 글쓰기 시간이 아닙니다.",
    );
    const extraPrompt = c.blend ? clean(b.extraPrompt, 180) : "";
    const pen = clean(b.pen, 24),
      prompt = clean(b.prompt, 180);
    check(
      pen &&
        !bad.test(pen) &&
        !c.works.some(
          (w) =>
            w !== mine &&
            w.pen.normalize().toLowerCase() === pen.normalize().toLowerCase(),
        ),
      "다른 필명을 사용해 주세요.",
    );
    check(
      (!extraPrompt ||
        (extraPrompt !== prompt && c.prompts.includes(extraPrompt))) &&
        c.prompts.includes(prompt),
      "글감을 골라 주세요.",
    );
    check(
      !c.limit ||
        [prompt, extraPrompt]
          .filter(Boolean)
          .every(
            (p) =>
              c.works.filter(
                (w) => w !== mine && (w.prompt === p || w.extraPrompt === p),
              ).length < c.limit,
          ),
      "마감된 글감입니다.",
    );
    check(
      !mine || b.version === mine.version,
      "다른 창의 수정본이 있어요. 새로고침 후 확인해 주세요.",
    );
    const submitted = a === "submit";
    const title = clean(b.title),
      body = clean(b.body, 18000),
      picture = clean(b.picture, 24);
    if (submitted) {
      const warnings = limits(
        c,
        { body, picture, paper: !!b.paper && c.mode === modes[3] },
        id,
      );
      check(
        !warnings.length ||
          (c.policy !== "엄격형" && (c.policy !== "권장형" || b.confirmed)),
        warnings.join(" · "),
      );
      check(title, "제목을 입력하세요.");
      check(
        c.mode === modes[2] ||
          (c.mode === modes[1] && picture) ||
          (c.mode === modes[0] && body) ||
          (c.mode === modes[3] && (body || picture || b.paper)),
        "작성 방법에 맞게 글이나 사진을 제출하세요.",
      );
    }
    const data = {
      id: mine?.id || uid(),
      author: id,
      version: (mine?.version || 0) + 1,
      pen,
      prompt,
      avatar: clean(b.avatar, 8),
      extraPrompt,
      paper: !!b.paper,
      photos: z
        .array(z.string().length(20))
        .max(4)
        .parse(b.photos || []),
      plan: z
        .array(z.string().max(1600))
        .max(10)
        .parse(b.plan || []),
      activity: Date.now(),
      drafts:
        mine?.body && mine.body !== body
          ? [...(mine.drafts || []), mine.body].slice(-5)
          : mine?.drafts,
      title,
      body,
      picture,
      submitted,
      approved: false,
    };
    if (mine) Object.assign(mine, data);
    else c.works.push(data);
    return;
  }
  if (
    !t &&
    a === "vote" &&
    c.stage === 2 &&
    work?.approved &&
    work.author !== id &&
    c.tasks[id]?.includes(work.id)
  ) {
    (c.votes ??= {})[id] = work.id;
    return;
  }
  if (t && a === "feedback" && work?.approved && c.stage === 6) {
    work.feedback = clean(b.text, 900);
    return;
  }
  if (t && a === "excuse" && [2, 3].includes(c.stage) && work?.approved) {
    const list = c.tasks[b.sid];
    check(
      list?.includes(work.id) &&
        !c.reviews.some(
          (x) => x.by === b.sid && x.work === work.id && !x.invalid,
        ),
    );
    check(
      Object.entries(c.tasks).some(
        ([sid, t]) =>
          sid !== b.sid && sid !== work.author && t.includes(work.id),
      ) || c.weight === 0,
      "다른 심사자가 한 명 이상 필요해요.",
    );
    c.tasks[b.sid] = list.filter((k) => k !== work.id);
    log("미완료 심사 제외 " + work.id);
    return;
  }
  if (a === "review") {
    const prior = c.reviews.find((v) => v.by === id && v.work === b.work);
    check(
      t || (c.stage === 2 && !prior?.locked),
      "선생님이 심사를 마감했어요.",
    );
    check(
      [2, 3].includes(c.stage) &&
        work?.approved &&
        (t || c.tasks[id]?.includes(work.id)),
    );

    const readOnly = c.format === "감상 중심" && !t;
    const marks = readOnly ? [] : z.array(num(200)).parse(b.marks);
    const maxima = readOnly
      ? []
      : t && c.method === methods[1]
        ? [200]
        : c.rubric.filter((v) => t || !v.teacher).map((v) => v.max);
    check(
      maxima.length === marks.length && marks.every((n, i) => n <= maxima[i]),
      "심사 점수를 확인하세요.",
    );
    const note = clean(b.note, 500);
    check(
      !b.quote || work.body.includes(clean(b.quote, 250)),
      "작품 속 문장을 선택해 주세요.",
    );
    check(note, "한 줄 평을 작성하세요.");
    const reviews = c.reviews.filter((x) => x.by === id && x.work !== work.id);
    const points = sum(marks);
    const flag = [
      bad.test(note) && "표현 확인",
      reviews.some((x) => x.note === note) && "반복 문구",
      !readOnly &&
        reviews.length >= 3 &&
        reviews.every((x) => x.points === points) &&
        "같은 점수",
      !t && b.seconds < 5 && "읽기 시간",
      !readOnly && (!points || points === maximum(c, t)) && "점수 확인",
    ]
      .filter(Boolean)
      .join(" · ");
    c.reviews = c.reviews.filter((x) => x.by !== id || x.work !== work.id);
    if (c.scratch) delete c.scratch[id + "/" + work.id];
    if (t) c.deferred = c.deferred?.filter((k) => k !== work.id);
    c.reviews.push({
      by: id,
      work: work.id,
      marks,
      note,
      flag,
      points,
      invalid: false,
      roundLabel: c.finalists ? "결선" : undefined,
      hidden:
        bad.test(note) ||
        bad.test(clean(b.improve, 300)) ||
        (!!prior?.hidden && !prior?.request),
      approved: t && !prior?.hidden,
      locked: prior?.locked,
      history: prior
        ? [
            ...(prior.history || []),
            prior.points + "점 · " + prior.note + " " + (prior.improve || ""),
          ].slice(-8)
        : [],
      quote: clean(b.quote, 250),
      improve: clean(b.improve, 300),
    });
    return;
  }
  if (t && a === "moderate" && c.stage >= 2) {
    const rev = (b.qual ? c.preliminary : c.reviews)?.find(
      (x) => x.work === b.work && x.by === b.by,
    );
    check(rev);
    if (b.resolve) {
      rev.report = "";
      rev.hidden = true;
      rev.locked = true;
      return;
    }
    if (b.rewrite) {
      check(!b.qual && c.stage === 2);
      rev.request = clean(b.rewrite, 180);
      rev.invalid = true;
      rev.locked = false;
      rev.hidden = true;
      rev.approved = false;
      return;
    }
    if (b.unlock) {
      check(c.stage === 2);
      rev.locked = false;
      rev.hidden = true;
      rev.approved = false;
    } else {
      rev.locked = true;
      if (b.publish) {
        rev.approved = true;
        rev.hidden = false;
        rev.report = "";
      } else if (b.hide) rev.hidden = !rev.hidden;
      else {
        check(!b.qual && c.stage < 4);
        rev.invalid = !rev.invalid;
      }
    }
    log("심사 확인 " + b.work);
    return;
  }
  if (t && a === "supplement" && c.stage === 2 && work?.approved) {
    const tasks = c.tasks[b.sid];
    check(
      tasks?.includes(work.id) &&
        r.roster.some((x) => x.id === b.sid) &&
        b.sid !== work.author,
    );
    const to = c.tasks[b.to];
    check(
      to &&
        !to.includes(work.id) &&
        b.to !== work.author &&
        !r.roster.find((x) => x.id === b.to)?.absent &&
        !c.reviews.some(
          (v) => v.by === b.sid && v.work === work.id && !v.invalid,
        ),
      "다른 심사위원을 골라 주세요.",
    );
    c.tasks[b.sid] = tasks.filter((k) => k !== work.id);
    to.push(work.id);
    log("보완 심사 배정");
    return;
  }
  if (t && a === "extra" && work && c.stage === 3) {
    c.extras[work.id] = num(c.bonus).parse(b.value);
    log("가산점 변경");
    return;
  }
  if (t && a === "award" && work?.approved && c.stage === 4) {
    c.awards[work.id] = clean(b.value, 30);
    log("시상 변경");
    return;
  }
  if (!t && mine?.approved && c.stage === 6 && a === "reflect") {
    if (c.scratch) delete c.scratch[id + "/reflect"];
    mine.applied = z
      .array(z.string().max(30))
      .max(60)
      .parse(b.applied || []);
    mine.reflection = z.array(z.string().max(1500)).length(6).parse(b.answers);
    const value = clean(b.text, 18000);
    if (value && value !== mine.revision) {
      mine.versions = [...(mine.versions || []), value].slice(-5);
      mine.revision = value;
    }
    return;
  }
  check(false, "이 단계에서는 사용할 수 없습니다.");
}
export function view(r: Room, id: string, focus = "") {
  const summary = (c: Contest, person?: string) => ({
    ...spec.parse(c),
    id: c.id,
    stored: c.stored,
    summaryOnly: true,
    created: c.created,
    stage: c.stage,
    end: 0,
    remaining: 0,
    judges: [],
    tasks: {},
    log: [],
    extras: {},
    reviews: [],
    canUndo: false,
    awards: person
      ? Object.fromEntries(
          c.works
            .filter((w) => w.author === person)
            .map((w) => [w.id, c.awards[w.id]]),
        )
      : c.awards,
    awardsExtra: person ? { [person]: c.awardsExtra?.[person] } : c.awardsExtra,
    ranks: c.ranks.filter(
      (x) =>
        !person || c.works.some((w) => w.author === person && w.id === x.work),
    ),
    works: c.works
      .filter((w) => w.approved && (!person || w.author === person))
      .map((w) => ({
        id: w.id,
        author: w.author,
        pen: w.pen,
        title: w.title,
        body: "",
        picture: "",
        approved: true,
        submitted: true,
        prompt: w.prompt,
        totals: {
          ...units(w.revision || w.body),
          revised: !!w.revision && w.body !== w.revision,
          reviews: allNotes(c).filter((v) => v.by === w.author && !v.invalid)
            .length,
        },
      })),
  });
  if (id === "teacher")
    return {
      ...r,
      contests: r.contests.map(({ checkpoint, earlier, scratch, ...c }) =>
        c.stored || (!!focus && c.id !== focus && c.stage === 6)
          ? summary(c)
          : {
              points: checkpoint
                ? [checkpoint, ...(earlier || [])].map(
                    (x) => x.savedAt || c.savedAt || 0,
                  )
                : [],
              ...c,
              scratch: Object.fromEntries(
                Object.entries(scratch || {}).filter(([k]) =>
                  k.startsWith("teacher/"),
                ),
              ),
              canUndo: !!checkpoint,
            },
      ),
    };
  const s = r.roster.find((s) => s.id === id);
  check(s && !s.absent && !r.archived, "선생님께 입장 상태를 확인해 주세요.");
  return {
    name: r.name,
    code: r.code,
    unit: r.unit,
    notice: r.notice,
    roster: [
      {
        id,
        name: s.name,
        help: s.help,
        message: s.message,
        bio: s.bio,
        goalText: s.goalText,
        consent: s.consent,
      },
    ],
    contests: r.contests
      .filter((c) => c.stage || c.start)
      .map((c): any => {
        if (c.stored || (focus && c.id !== focus && c.stage === 6))
          return summary(c, id);
        const mine = c.works.find((w) => w.author === id);
        const tasks = (c.tasks[id] || []).filter((k) =>
          c.works.some((w) => w.id === k && w.approved),
        );
        const show = c.stage >= 5;
        const options = spec.parse(c);
        return {
          ...options,
          judges: [],
          scratch: Object.fromEntries(
            Object.entries(c.scratch || {}).filter(([k]) =>
              k.startsWith(id + "/"),
            ),
          ),
          suspended: c.suspended,
          finalists: c.finalists ? [] : undefined,
          created: c.created,
          late: c.late?.includes(id) ? [id] : [],
          extraTime: { [id]: c.extraTime?.[id] || 0 },
          classTotal: c.reviews.filter((x) => x.by !== "teacher" && !x.invalid)
            .length,
          featured: c.featured,
          lesson: c.lesson,
          selectedEdit: c.selectedEdit,
          sharedEdits: { [id]: c.sharedEdits?.[id] },
          awardsExtra: show ? { [id]: c.awardsExtra?.[id] } : {},
          pick: c.votes?.[id] || "",
          id: c.id,
          stage: c.stage,
          end: c.end,
          remaining: c.remaining,
          counts: c.prompts.map(
            (p) =>
              c.works.filter((w) => w.prompt === p || w.extraPrompt === p)
                .length,
          ),
          tasks: { [id]: tasks },
          works: c.works.flatMap((w): any[] =>
            w === mine
              ? [w]
              : w.approved &&
                  ((c.stage >= 2 &&
                    (tasks.includes(w.id) || w.id === c.featured)) ||
                    (show && c.awards[w.id]))
                ? [
                    {
                      id: w.id,
                      title: w.title,
                      body: w.body,
                      picture: w.picture,
                      photos: w.photos,
                      prompt: w.prompt,
                      extraPrompt: w.extraPrompt,
                      pen:
                        !c.anonymous || (show && c.awards[w.id]) ? w.pen : "",
                      approved: true,
                    },
                  ]
                : [],
          ),
          reviews: (show ? allNotes(c) : c.reviews).flatMap((v): any[] =>
            v.by === id
              ? [
                  {
                    ...v,
                    history: undefined,
                    report: undefined,
                    flag: undefined,
                  },
                ]
              : show && v.work === mine?.id && allowedReview(c, v)
                ? [
                    {
                      note: v.note,
                      roundLabel: v.roundLabel,
                      quote: v.quote,
                      improve: v.improve,
                      ref: hashNote(v),
                      by: v.by === "teacher" ? "teacher" : "peer",
                      marks: v.marks,
                    },
                  ]
                : [],
          ),
          awards: show ? c.awards : {},
          ranks: show
            ? c.ranks
                .filter((x) => x.work === mine?.id)
                .map(({ rank, ...x }) => x)
            : [],
        };
      }),
  };
}
export function demo(r: Room) {
  const c = newContest({
    ...preset(0),
    weight: 0,
    name: "제1회 우리 반 이야기 축제",
  });
  c.stage = 1;
  c.end = Date.now() + 4800000;
  c.works = r.roster.map((s, i) => ({
    id: uid(),
    author: s.id,
    title: ["첫 박수", "달빛 우체통", "파란 운동화", "어제의 나에게"][i],
    body: [
      "무대 위에 서니 가사가 하나도 떠오르지 않았다. 그때 맨 앞줄의 친구가 박자를 맞춰 손뼉을 쳤다. 나도 한 소절을 시작했다.",
      "보름달이 뜨면 우체통이 반짝인다. 나는 지난해 이사 간 친구에게 처음으로 편지를 썼다.",
      "운동장 끝에서 마지막 주자가 달려왔다. 나는 친구 옆에서 결승선까지 함께 걸었다.",
      "어제는 자전거를 타다 여섯 번이나 넘어졌다. 오늘은 손을 놓아도 씽씽 달렸다. 어제의 내가 포기하지 않아 참 다행이다.",
    ][i],
    pen: ["바다", "나무", "보리", "토리"][i],
    picture: "",
    prompt: c.prompts[1],
    submitted: true,
    approved: false,
  }));
  r.contests.push(c);
}
