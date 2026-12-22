import { createHash, randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import {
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
});
export function newContest(data: any) {
  const o = spec.parse(data);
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
  else
    for (const w of c.works.filter(
      (x) =>
        x.approved &&
        !c.finalists &&
        !Object.values(c.tasks).some((ids) => ids.includes(x.id)),
    ))
      addLate(c, r, w);
  if (c.judging !== judging[4])
    check(
      c.works
        .filter((w) => w.approved)
        .every(
          (w) =>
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
    .update(v.by + ":" + v.work)
    .digest("hex")
    .slice(0, 20);
}
function backup(c: Contest) {
  c.checkpoint = structuredClone({ ...c, checkpoint: undefined });
  c.savedAt = Date.now();
}
function reassign(c: Contest, r: Room, only?: string) {
  for (const [sid, tasks] of Object.entries(structuredClone(c.tasks))) {
    if (only && only !== sid) continue;
    for (const key of [...tasks]) {
      if (c.reviews.some((x) => x.by === sid && x.work === key && !x.invalid))
        continue;
      const author = c.works.find((x) => x.id === key)?.author;
      const options = r.roster
        .filter(
          (s) =>
            !s.absent &&
            s.id !== sid &&
            s.id !== author &&
            c.tasks[s.id] &&
            !c.tasks[s.id].includes(key),
        )
        .sort((x, y) => c.tasks[x.id].length - c.tasks[y.id].length);
      const to = options[0]?.id;
      if (to && author !== sid) c.tasks[to].push(key);
      else if (
        sid !== author &&
        !Object.entries(c.tasks).some(
          ([other, ks]) =>
            other !== sid &&
            other !== author &&
            ks.includes(key) &&
            (!r.roster.find((s) => s.id === other)?.absent ||
              c.reviews.some(
                (x) => x.by === other && x.work === key && !x.invalid,
              )),
        )
      )
        continue;
      c.tasks[sid] = c.tasks[sid].filter((k) => k !== key);
    }
  }
}
function addLate(c: Contest, r: Room, w: Work) {
  const peers = r.roster
    .filter(
      (s) =>
        !s.absent &&
        s.id !== w.author &&
        (c.judging !== judging[3] || c.judges.includes(s.id)) &&
        c.tasks[s.id],
    )
    .sort((x, y) => c.tasks[x.id].length - c.tasks[y.id].length);
  if (c.judging === judging[4]) return;
  check(peers.length, "심사자를 먼저 복귀시켜 주세요.");
  const n = c.judging === judging[2] ? c.count : peers.length;
  for (const s of peers.slice(0, n))
    if (!c.tasks[s.id].includes(w.id)) c.tasks[s.id].push(w.id);
  if (c.judging !== judging[3] || c.judges.includes(w.author)) {
    c.tasks[w.author] =
      c.tasks[w.author] ||
      shuffle(
        c.works.filter((x) => x.approved && x.id !== w.id).map((x) => x.id),
      )
        .slice(0, c.judging === judging[2] ? n : 50)
        .concat(c.self ? [w.id] : []);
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
    if (a === "profile") {
      student.bio = clean(b.text, 120);
      return;
    }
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
    if (a === "observe") s.observed = clean(b.text, 1200);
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
          for (const c of r.contests)
            if ([2, 3].includes(c.stage)) reassign(c, r, s.id);
        }
      }
      return;
    }
  }
  const c = r.contests.find((c) => c.id === b.cid);
  check(c, "대회를 찾을 수 없어요.");
  const work = c.works.find((w) => w.id === b.work);
  const mine = c.works.find((w) => w.author === id);
  const log = (s: string) => c.log.unshift(new Date().toISOString() + " " + s);
  const late = !!c.late?.includes(id);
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
    const prev = c.checkpoint;
    const current = { ...c, checkpoint: undefined };
    Object.keys(c).forEach((k) => delete c[k]);
    Object.assign(c, prev, { checkpoint: current });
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
    c.stored = !c.stored;
    return;
  }
  check(!c.suspended && !c.stored, "선생님이 수업을 잠시 멈췄어요.");
  const peer = r.roster.find((x) => x.id === b.sid);
  if (t && a === "extend" && peer && c.stage === 1) {
    (c.extraTime ??= {})[peer.id] = (c.extraTime?.[peer.id] || 0) + 300;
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
    const idx = c.reviews.filter(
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
    const scores = grade(c);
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
    backup(c);
    const n = Math.max(2, Math.ceil(scores.length / 3));
    c.finalists = scores
      .filter((x) => x.percent >= scores[n - 1].percent)
      .map((x) => x.work);
    c.scratch = {};
    c.preliminary = c.reviews.filter((x) => x.by !== "teacher");
    c.reviews = c.reviews.filter((x) => x.by === "teacher");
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
  if (t && a === "rebalance" && [2, 3].includes(c.stage)) {
    reassign(c, r, b.sid);
    log("미완료 심사 정리");
    return;
  }
  if (t && a === "extraAward" && peer && [4, 6].includes(c.stage)) {
    (c.awardsExtra ??= {})[peer.id] = clean(b.value, 40);
    return;
  }
  if (t && a === "next") {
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
    backup(c);
    check(b.stage === c.stage && c.stage < 6, "현재 단계를 다시 확인하세요.");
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
      c.awards = suggestions(c);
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
    backup(c);
    if (c.stage === 2) {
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
    const o = spec.parse(b.options);
    newContest(o);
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
      w.approved = !b.refuse;
      if (c.stage > 1 && w.approved) addLate(c, r, w);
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
      reviews.length >= 3 &&
        reviews.every((x) => x.points === points) &&
        "같은 점수",
      !t && b.seconds < 5 && "읽기 시간",
      (!points || points === maximum(c, t)) && "점수 확인",
    ]
      .filter(Boolean)
      .join(" · ");
    c.reviews = c.reviews.filter((x) => x.by !== id || x.work !== work.id);
    if (c.scratch) delete c.scratch[id + "/" + work.id];
    c.reviews.push({
      by: id,
      work: work.id,
      marks,
      note,
      flag,
      points,
      invalid: false,
      hidden:
        bad.test(note) || bad.test(clean(b.improve, 300)) || !!prior?.hidden,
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
    const rev = c.reviews.find((x) => x.work === b.work && x.by === b.by);
    check(rev);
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
        check(c.stage < 4);
        rev.invalid = !rev.invalid;
      }
    }
    log("심사 확인 " + b.work);
    return;
  }
  if (t && a === "supplement" && [2, 3].includes(c.stage) && work?.approved) {
    const tasks = c.tasks[b.sid];
    check(
      tasks?.includes(work.id) &&
        r.roster.some((x) => x.id === b.sid) &&
        b.sid !== work.author,
    );
    const to = c.tasks[b.to];
    check(
      to && !to.includes(work.id) && b.to !== work.author,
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
export function view(r: Room, id: string) {
  if (id === "teacher")
    return {
      ...r,
      contests: r.contests.map(({ checkpoint, scratch, ...c }) =>
        c.stored
          ? {
              ...c,
              reviews: [],
              works: [],
              tasks: {},
              preliminary: undefined,
              ranks: [],
              log: [],
              canUndo: false,
            }
          : {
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
        consent: s.consent,
      },
    ],
    contests: r.contests
      .filter((c) => !c.stored && (c.stage || c.start))
      .map((c) => {
        const mine = c.works.find((w) => w.author === id);
        const tasks = c.tasks[id] || [];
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
          reviews: c.reviews.flatMap((v): any[] =>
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
