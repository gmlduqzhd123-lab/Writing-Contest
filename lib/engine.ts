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
  writingOpen,
  lateOpen,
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
import { fairness, closing, remainingSteps } from "./round4";
import { classroomAction, guideSchema } from "./class-actions";
import { reveal } from "./classwork";
import { preset } from "./catalog";
import { measure } from "./round4";
import { program } from "./program";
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
  guide: guideSchema.optional(),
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
  requireQuote: z.boolean().optional(),
  requireImprove: z.boolean().optional(),
  goal: num(2500).optional(),
  purpose: z.enum(["대회", "감상 나눔", "성장"]).optional(),
  term: z.string().max(30).optional(),
  support: num(4).optional(),
  minNotes: num(10).optional(),
  qualWeight: num().optional(),
  tieRule: z.enum(["공동 진출", "교사 선택"]).optional(),
  planMinutes: num(360).optional(),
  reflectionRequired: z.boolean().optional(),
  requiredAnswers: z.array(num(5)).max(6).optional(),
});
export function newContest(data: any) {
  const o = spec.parse(data);
  check(
    !o.guide?.maximum || o.guide.maximum >= o.words,
    "최대 글자 수를 최소 글자 수 이상으로 설정하세요.",
  );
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
export function proof(c: Contest, w: Work, s?: Student) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        w.id,
        w.title,
        w.pen,
        w.body,
        w.revision,
        w.picture,
        w.photos,
        ...(w.paperPhotos?.length ? [w.paperPhotos] : []),
        s?.name,
        s?.bio,
        s?.consent,
        allNotes(c)
          .filter(
            (v) => v.work === w.id && v.by !== w.author && allowedReview(c, v),
          )
          .map((v) => v.note)
          .sort(),
      ]),
    )
    .digest("hex");
}
function edition(w: Work, stamp: string) {
  return {
    stamp,
    body: w.revision || w.body,
    title: w.title,
    pen: w.pen,
    at: Date.now(),
  };
}
function publishEdition(r: Room, w: Work, next: ReturnType<typeof edition>) {
  const item = r.exhibits![w.id];
  const old = item.edition;
  item.previous = [...(old ? [old] : []), ...(item.previous || [])]
    .filter((x) => x.stamp !== next.stamp)
    .slice(0, 4);
  item.edition = next;
  item.stamp = next.stamp;
  item.lines = {};
  item.cheers = [];
  item.nominations = [];
  delete item.comments;
  delete item.featured;
  delete item.token;
  delete item.until;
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
  function record(key: string, event: string) {
    const map = (r.publicationLog ??= {});
    map[key] = [{ at: Date.now(), event }, ...(map[key] || [])].slice(0, 60);
  }
  const student = r.roster.find((s) => s.id === id);
  check(t || (student && !student.absent && !r.archived));
  if (classroomAction(r, id, b)) return;
  if (!t && student) {
    student.seen = Date.now();
    if (a === "goalText") {
      student.goalText = clean(b.text, 150);
      return;
    }
    if (a === "profile") {
      const bio = clean(b.text, 120);
      if (bio !== student.bio) {
        for (const c of r.contests)
          for (const w of c.works)
            if (w.author === id) {
              delete w.finalStamp;
              delete w.finalAt;
              if (r.exhibits) delete r.exhibits[w.id];
            }
      }
      student.bio = bio;
      return;
    }
  }
  if (t && a === "series") {
    const band = num(2).parse(b.band),
      seriesId = uid();
    const goals = z.array(z.string().trim().max(500)).length(8).parse(b.goals),
      dates = z.array(z.string().max(40)).length(8).parse(b.dates);
    const term = clean(b.term, 30) || "8차시 수업";
    const list = dates.map((start, i) => {
      const o = program(band, i);
      return {
        ...newContest({ ...o, term, rule: goals[i] || o.rule, start }),
        seriesId,
        lessonNo: i + 1,
      };
    });
    r.contests.unshift(...list);
    return;
  }
  if (t && a === "editor") {
    const st = r.roster.find((s) => s.id === b.sid);
    check(st);
    st.editor = b.value === true;
    return;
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
  if (t && a === "today") {
    const x = r.contests.find((c) => c.id === b.cid);
    check(x?.stage && !x.stored);
    r.today = b.remove ? undefined : x.id;
    return;
  }
  if (t && a === "roomNotice") {
    r.notice = clean(b.text, 240);
    return;
  }
  if (t && a === "logoutAll") {
    r.roster.forEach((s) => {
      if (b.grace && s.session) {
        s.logoutAt = Date.now() + 30000;
        return;
      }
      delete s.logoutAt;
      s.session = uid();
      s.seen = 0;
    });
    return;
  }
  if (t && ["disconnect", "observe", "consent"].includes(a)) {
    const s = r.roster.find((x) => x.id === b.sid);
    check(s);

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
    if (a === "consent") {
      s.consent = !!b.value;
      for (const x of r.contests)
        for (const w of x.works)
          if (w.author === s.id)
            record(
              w.id,
              s.consent
                ? "작품집 동의 확인"
                : "수록 동의 철회 · 전시 및 공유 종료",
            );
      if (s.consent === false)
        for (const c of r.contests)
          for (const w of c.works)
            if (w.author === s.id) {
              delete w.finalStamp;
              delete w.finalAt;
              if (r.exhibits) delete r.exhibits[w.id];
            }
    }
    if (a === "disconnect") {
      s.session = uid();
      s.seen = 0;
    }
    return;
  }
  if (t) {
    if (a === "create") {
      const created = newContest(b.options);
      if (b.startNow === true)
        check(
          !r.archived && !created.start,
          "보관 여부와 예약 시간을 확인하세요.",
        );
      r.contests.unshift(created);
      if (b.startNow === true) {
        mutate(r, id, { cid: created.id, action: "next", stage: 0 });
        r.today = created.id;
      }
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
      if (r.archived) {
        for (const ex of Object.values(r.exhibits || {})) {
          delete ex.token;
          delete ex.until;
        }
        for (const s of r.roster) {
          s.session = uid();
          s.seen = 0;
          delete s.logoutAt;
        }
      }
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
  if (
    (t && ["direct", "resolve", "notice"].includes(a)) ||
    (!t && ["help", "ack"].includes(a))
  ) {
    check(!c.stored && (t || c.stage > 0));
    const at = Date.now(),
      sid = t ? peer?.id : id;
    let text = "";
    if (a === "notice") {
      text = c.bulletin = clean(b.text, 240);
      for (const line of Object.values(c.signals || {})) delete line.noticeRead;
    } else {
      check(sid);
      const line = ((c.signals ??= {})[sid] ??= {});
      if (a === "help") {
        text = line.help = clean(b.text, 160);
        line.helpAt = at;
      }
      if (a === "resolve") {
        line.help = "";
        line.helpAt = undefined;
      }
      if (a === "direct") {
        text = line.message = clean(b.text, 220);
        line.readAt = undefined;
      }
      if (a === "ack") {
        if (b.message === line.message && line.message) line.readAt = at;
        if (b.notice === c.bulletin && c.bulletin) line.noticeRead = at;
        return;
      }
    }
    c.messages = [
      { kind: a, at, sid: a === "notice" ? undefined : sid, text },
      ...(c.messages || []),
    ].slice(0, 200);
    return;
  }
  const late = lateOpen(c, id);
  if (
    t &&
    (a === "next" || a === "finalRound") &&
    [1, 2, 3].includes(c.stage)
  ) {
    const waiting = c.late?.filter(
      (sid) =>
        lateOpen(c, sid) &&
        !c.works.some((w) => w.author === sid && w.submitted),
    );
    check(
      !waiting?.length,
      "추가 제출을 기다리는 학생이 있어요. 제출 또는 취소 후 진행하세요.",
    );
    if (a === "finalRound")
      check(
        !c.works.some((w) => w.submitted && !w.approved),
        "추가 제출작을 확인하세요.",
      );
  }
  if (["scan", "defer", "paperState"].includes(a))
    check(!c.suspended && !c.stored, "수업 재개 후 진행해 주세요.");
  if (
    !t &&
    a === "goalCheck" &&
    mine?.approved &&
    c.stage >= 5 &&
    student?.goalText
  ) {
    mine.goalCheck = { text: student.goalText, met: b.value === true };
    return;
  }
  if (t && a === "unlist" && work) {
    record(work.id, "전시 및 공유 종료");
    if (r.exhibits) delete r.exhibits[work.id];
    return;
  }
  if (
    work?.approved &&
    c.stage >= 5 &&
    ["exhibit", "share", "cheer", "line", "nominate"].includes(a)
  ) {
    const author = r.roster.find((s) => s.id === work.author),
      stamp = proof(c, work, author);
    check(author?.consent && !r.archived, "동의와 최종 검수를 확인하세요.");
    const items = (r.exhibits ??= {}),
      ex = items[work.id];
    if (t && a === "exhibit") {
      check(
        work.finalStamp === stamp &&
          stamp === b.proof &&
          (work.revision || work.body),
        "최종 글을 확인하세요.",
      );
      check(!ex, "이미 전시 중인 작품입니다.");
      record(
        work.id,
        "학급 전시 동의 확인" + (b.art?.length ? " · 삽화 포함" : ""),
      );
      items[work.id] = {
        art: z
          .array(z.string().length(20))
          .max(5)
          .parse(b.art || []),
        label: z
          .enum(["우리 반 작품", "이달의 작가", "명예의 전당"])
          .parse(b.label),
        term: clean(b.term, 30) || "우리 반",
        stamp,
        edition: edition(work, stamp),
        cheers: [],
        lines: {},
      };
      return;
    }
    check(
      ex && (ex.edition || (ex.stamp === stamp && work.finalStamp === stamp)),
    );
    if (t && a === "share") {
      if (b.enable) {
        check(
          b.consent === true &&
            b.proof === stamp &&
            stamp === work.finalStamp &&
            ex.stamp === stamp,
          "외부 공유 동의를 먼저 확인하세요.",
        );
        record(work.id, "외부 공유 동의 확인 · 본문만 7일");
        ex.token = randomBytes(24).toString("hex");
        ex.until = Date.now() + 7 * 86400000;
      } else {
        record(work.id, "외부 공유 중단");
        delete ex.token;
        delete ex.until;
      }
      return;
    }
    check(!t && work.author !== id);
    if (a === "nominate") {
      check(student?.editor);
      const votes = ex.nominations || [];
      ex.nominations = votes.includes(id)
        ? votes.filter((x) => x !== id)
        : votes.concat(id);
      return;
    }
    if (a === "cheer") {
      ex.cheers = ex.cheers.includes(id)
        ? ex.cheers.filter((x) => x !== id)
        : [...ex.cheers, id];
      return;
    }
    if (a === "line") {
      const text = clean(b.text, 200);
      check((ex.edition?.body || work.revision || work.body).includes(text));
      ex.lines[id] = text;
      return;
    }
    check(false);
  }
  if (t && a === "restoreEdition" && work?.approved && c.stage >= 5) {
    const old = r.exhibits?.[work.id]?.previous?.find(
      (x) => x.stamp === b.stamp,
    );
    check(
      old && r.roster.find((s) => s.id === work.author)?.consent && !r.archived,
    );
    record(work.id, "이전 전시본 복원 · 공유 종료");
    publishEdition(r, work, old);
    log("이전 전시본 복원");
    return;
  }
  if (t && a === "proof" && c.stage >= 5 && work?.approved) {
    const author = r.roster.find((x) => x.id === work.author);
    check(author?.consent, "수록 동의를 먼저 확인하세요.");
    const stamp = proof(c, work, author);
    check(
      stamp === b.proof,
      "변경된 내용이 있어요. 새로고침 후 다시 확인하세요.",
    );
    check(
      work.body || work.revision || work.picture || work.paperPhotos?.length,
      "원고 또는 사진을 먼저 등록하세요.",
    );
    if (r.exhibits?.[work.id]) {
      if (b.cancel) delete r.exhibits[work.id];
      else if (b.replace === true)
        publishEdition(r, work, edition(work, stamp));
    }
    record(
      work.id,
      b.cancel
        ? "검수 취소 · 전시 종료"
        : b.replace
          ? "수정본 교체 · 공유 종료"
          : "작품집 검수 및 동의 확인",
    );
    work.finalStamp = b.cancel ? undefined : stamp;
    work.finalAt = b.cancel ? undefined : Date.now();
    log("작품집 검수 " + (b.cancel ? "취소" : "완료"));
    return;
  }
  if (t && a === "undoBatch") {
    const batch = c.batch;
    check(
      batch &&
        batch.id === b.batch &&
        batch.stage === c.stage &&
        Date.now() - batch.at <= 300000,
      "같은 단계에서 5분 이내에만 취소할 수 있어요.",
    );
    const list = allNotes(c).filter((v) => v.batchId === batch.id);
    check(
      list.length === batch.count,
      "다시 검토한 의견이 있어 개별 변경이 필요합니다.",
    );
    for (const v of list) {
      v.locked = v.wasLocked;
      v.approved = false;
      delete v.batchId;
      delete v.wasLocked;
    }
    delete c.batch;
    log("일괄 승인 취소");
    return;
  }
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
          !v.approved &&
          v.by !== "teacher" &&
          reviewGroup(c, v) === "일반" &&
          !v.invalid &&
          !v.hidden &&
          !v.report,
      ),
      "검토가 필요한 평이 포함되어 있어요. 다시 확인해 주세요.",
    );
    check(new Set(items).size === items.length);
    c.batch = {
      id: uid(),
      at: Date.now(),
      count: items.length,
      stage: c.stage,
    };
    for (const v of items) {
      v!.batchId = c.batch.id;
      v!.wasLocked = v!.locked;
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
    check(
      c.stage === 1 &&
        (work.paper || work.picture || work.title.startsWith("종이 작품")) &&
        !work.approved,
      "승인 전 종이 작품만 변경할 수 있습니다.",
    );
    const state = z.enum(["준비", "배부", "작성 중", "회수"]).parse(b.value);
    check(
      !work.submitted || work.body || work.picture || state === "회수",
      "회수를 취소하려면 작품을 돌려주세요.",
    );
    if (state === "회수" && !work.body && !work.picture) {
      work.submitted = true;
      work.activity = Date.now();
      work.version = (work.version || 0) + 1;
    }
    work.handoff = state;
    return;
  }
  if (t && a === "scan" && peer && c.stage === 1) {
    const w = c.works.find((w) => w.author === peer.id);
    check(
      !w?.approved && !w?.paperPhotos?.length && !peer.absent,
      "승인 여부와 기존 촬영본을 확인하세요.",
    );
    const pics = z.array(z.string().length(20)).min(1).max(5).parse(b.images);
    if (w && (w.body || w.picture || w.plan?.some(Boolean))) {
      w.paperPhotos = pics;
      w.handoff = "회수";
      w.paper = true;
      return;
    }
    const item = {
      title: clean(b.title) || w?.title || "종이 작품",
      paper: true,
      handoff: "회수",
      pen: w?.pen || "작가 " + (r.roster.indexOf(peer) + 1),
      prompt: w?.prompt || c.prompts[0],
      picture: "",
      paperPhotos: pics,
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
  if (t && a === "closeWriting" && c.stage === 1 && !c.suspended && !c.stored) {
    c.closeAt = b.reopen ? undefined : Date.now() + 15000;
    log(b.reopen ? "마감 해제" : "글쓰기 마감 예고");
    return;
  }
  if (t && a === "suspend" && !c.stored) {
    c.suspended = !c.suspended;
    if (c.suspended) {
      c.suspendedAt = Date.now();
      c.explanation = clean(b.explanation, 500);
    } else if (c.suspendedAt) {
      const gap = Date.now() - c.suspendedAt;
      if (c.end) c.end += gap;
      if (c.closeAt && c.closeAt > c.suspendedAt) c.closeAt += gap;
      for (const key of Object.keys(c.lateUntil || {}))
        if (c.lateUntil![key] > c.suspendedAt) c.lateUntil![key] += gap;
      delete c.explanation;
      delete c.suspendedAt;
    }
    log(c.suspended ? "수업 중단" : "수업 재개");
    return;
  }
  if (t && a === "followUp" && c.stage === 6 && !c.stored && work?.approved) {
    const reason = clean(b.reason, 180);
    check(reason, "사유를 적어 주세요.");
    work.waived = b.waive ? reason : undefined;
    work.returnNote = b.waive ? undefined : reason;
    delete work.completedAt;
    log((b.waive ? "예외 완료" : "재작성 요청") + " · " + work.title);
    return;
  }
  if (t && a === "storeContest" && c.stage >= 5) {
    if (!c.stored) {
      const q = closing(r, c);
      check(!q.reports.length, "미처리 신고를 먼저 확인하세요.");
      check(!q.hands.length, "도움 요청을 먼저 확인하세요.");
      check(
        !q.reviews.length && !q.pending.length,
        "미완료 심사와 승인 대기를 확인하세요.",
      );
      check(
        !q.waiting.length || b.confirmSaving,
        "저장 중인 학생을 확인하세요.",
      );
      check(
        !c.reflectionRequired || (c.stage === 6 && !q.need.length),
        "고쳐쓰기와 되돌아보기를 먼저 완료해 주세요.",
      );
      check(!q.need.some((w) => w.returnNote), "재작성 요청을 확인하세요.");
    }
    c.stored = !c.stored;
    if (c.stored && r.today === c.id) delete r.today;
    if (c.stored) {
      c.bulletin = "";
      c.signals = {};
    }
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
    (c.lateUntil ??= {})[peer.id] = c.late.includes(peer.id)
      ? Date.now() + num(120, 1).parse(b.minutes ?? 10) * 60000
      : 0;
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
    delete item.batchId;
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
    c.qualifyingScores = scores;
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
  if (
    t &&
    a === "regrade" &&
    c.finalists &&
    c.stage >= 4 &&
    !c.qualifyingScores
  ) {
    const ranks = grade(c);
    check(!ranks.some((x) => x.missing), "심사 누락을 확인하세요.");
    backup(c, r.keep);
    c.ranks = ranks;
    log("기존 예선 집계 정정 · 시상 내역 유지");
    return;
  }
  if (
    t &&
    a === "weights" &&
    c.stage === 3 &&
    c.method === "원본 합산" &&
    c.judging !== judging[1]
  ) {
    c.fixedPeer = b.value === null ? undefined : num().parse(b.value);
    log(
      c.fixedPeer === undefined
        ? "원본 합산 복귀"
        : "고정 비율 적용 · 친구 " + c.fixedPeer + "%",
    );
    return;
  }
  if (t && a === "next") {
    if (c.stage === 1 && c.closeAt)
      check(Date.now() >= c.closeAt, "마감 저장을 기다려 주세요.");
    if (c.stage === 3 && fairness(c).mixed)
      check(
        b.allowMixed === true,
        "심사 인원이 달라요. 반영 비율을 먼저 확인하세요.",
      );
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
    if (c.stage === 1) {
      delete c.closeAt;
      opening(c, r);
      c.late = [];
      c.lateUntil = {};
    }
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
      delete c.closeAt;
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
    if (
      c.stage === 1 &&
      (c.minutes !== o.minutes ||
        b.clockMode === "until" ||
        b.clockMode === "restart")
    ) {
      const mode = z
        .enum(["restart", "elapsed", "keep", "until"])
        .parse(b.clockMode ?? "elapsed");
      const used = Math.max(0, c.minutes * 60 - left(c));
      if (mode !== "keep") {
        const remaining =
          mode === "until"
            ? Math.ceil((Date.parse(b.until) - Date.now()) / 1000)
            : Math.max(0, o.minutes * 60 - (mode === "elapsed" ? used : 0));
        check(
          Number.isFinite(remaining) && remaining >= 0 && remaining <= 86400,
          "마감 시각을 24시간 이내로 지정하세요.",
        );
        c.remaining = remaining;
        if (c.end || mode === "until" || mode === "restart")
          c.end = Date.now() + remaining * 1000;
      }
      o.start = "";
    }
    Object.assign(c, o);
    if (!c.stage) c.remaining = c.minutes * 60;
    else c.start = "";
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
    for (const w of c.works)
      if (!w.approved && !w.handoff) {
        w.handoff = "준비";
        w.paper = true;
      }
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
          paper: true,
          handoff: "준비",
          submitted: false,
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
      if (
        b.refuse &&
        w.paper &&
        !w.body &&
        !w.picture &&
        !w.paperPhotos?.length
      )
        w.handoff = "작성 중";
    }
    return;
  }
  if (!t && ["draft", "submit"].includes(a)) {
    check(
      writingOpen(c, id) && !mine?.submitted,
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
      paper: !!mine?.handoff || !!b.paper || c.mode === modes[2],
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
      submitted: submitted && !!(body || picture),
      handoff:
        mine?.handoff ||
        (submitted && !body && !picture ? "작성 중" : undefined),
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
  if (
    work?.approved &&
    ["annotate", "fix", "verifyFix", "removeFix"].includes(a)
  ) {
    check(c.stage >= 2);
    const notes = (work.corrections ??= []);
    if (t && a === "annotate") {
      const start = num(18000).parse(b.start),
        quote = clean(b.quote, 500),
        note = clean(b.note, 400);
      check(
        notes.length < 40 &&
          quote &&
          note &&
          work.body.slice(start, start + quote.length) === quote,
        "원문에서 고칠 부분을 골라 주세요.",
      );
      notes.push({
        key: uid(),
        start,
        quote,
        note,
        kind: z.enum(["맞춤법", "표현", "구성", "내용"]).parse(b.kind),
      });
      return;
    }
    const item = notes.find((v) => v.key === b.key);
    check(item);
    if (t && a === "removeFix") {
      work.corrections = notes.filter((v) => v !== item);
      return;
    }
    if (t && a === "verifyFix" && item.after) {
      check(item.after === b.after);
      item.checked = !item.checked;
      return;
    }
    if (!t && mine === work && c.stage === 6 && a === "fix") {
      const after = clean(b.after, 500);
      check(
        after && after !== item.quote && mine.revision?.includes(after),
        "고쳐 쓴 글을 저장한 뒤 바꾼 문장을 골라 주세요.",
      );
      item.after = after;
      item.checked = false;
      return;
    }
    check(false);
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

    // Later teacher feedback may also be attached to non-finalists. Their scores stay frozen.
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
    if (!t) {
      const norm = (v: string) =>
        v
          .normalize("NFKC")
          .replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z0-9\p{L}]/giu, "")
          .toLowerCase();
      const improvement = clean(b.improve, 300);
      check(
        !prior?.request ||
          norm(note) !== norm(prior.note) ||
          norm(improvement) !== norm(prior.improve || ""),
        "수정 전과 같은 의견입니다. 잘한 점이나 개선할 점을 더 구체적으로 적어 주세요.",
      );
      check(
        !c.requireQuote || !work.body || clean(b.quote, 250),
        "근거 문장을 골라 주세요.",
      );
      check(!c.requireImprove || improvement, "개선할 점을 적어 주세요.");
    }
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
      seconds:
        !t && Number.isFinite(b.seconds)
          ? Math.min(3600, Math.max(0, b.seconds))
          : undefined,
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
  if (t && a === "quality" && c.stage >= 2) {
    const v = (b.qual ? c.preliminary : c.reviews)?.find(
      (x) => x.by === b.by && x.work === b.work,
    );
    check(v && !v.invalid && v.by !== "teacher");
    v.quality = z
      .enum(["", "근거가 뚜렷해요", "구체적으로 썼어요", "예를 더 들어 보세요"])
      .parse(b.value);
    return;
  }
  if (t && a === "moderate" && c.stage >= 2) {
    const rev = (b.qual ? c.preliminary : c.reviews)?.find(
      (x) => x.work === b.work && x.by === b.by,
    );
    check(rev);
    delete rev.batchId;
    delete rev.wasLocked;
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
    check(
      !c.finalists || c.finalists.includes(work.id),
      "예선 점수는 확정되었어요.",
    );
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
    const answers = z.array(z.string().max(1500)).length(6).parse(b.answers);
    const value = clean(b.text, 18000);
    const steps = remainingSteps(c, mine, answers, value);
    check(
      !(c.reflectionRequired || mine.returnNote) || !steps.length,
      steps.join(" · "),
    );
    mine.reflection = answers;
    delete mine.returnNote;
    mine.completedAt = steps.length ? undefined : Date.now();
    if (value && value !== (mine.revision || mine.body)) {
      const item = r.exhibits?.[mine.id];
      if (
        item &&
        !item.edition &&
        item.stamp === mine.finalStamp &&
        item.stamp === proof(c, mine, student)
      )
        item.edition = edition(mine, item.stamp);
      mine.versions = [...(mine.versions || []), value].slice(-5);
      mine.revision = value;
      delete mine.secondNote;
      delete mine.finalStamp;
      delete mine.finalAt;

      for (const item of mine.corrections || [])
        if (item.after && !value.includes(item.after)) {
          delete item.after;
          delete item.checked;
        }
    }
    return;
  }
  check(false, "이 단계에서는 사용할 수 없습니다.");
}
export function showcase(r: Room, id: string, token = "") {
  if (r.archived) return [];
  return r.contests.flatMap((c) =>
    c.stage < 5
      ? []
      : c.works.flatMap((w) => {
          const entry = r.exhibits?.[w.id],
            who = r.roster.find((s) => s.id === w.author);
          if (
            !entry ||
            !who?.consent ||
            !w.approved ||
            (!entry.edition &&
              (!w.finalStamp ||
                entry.stamp !== w.finalStamp ||
                proof(c, w, who) !== entry.stamp))
          )
            return [];
          const content = {
            title: entry.edition?.title ?? w.title,
            pen: entry.edition?.pen ?? w.pen,
            body: entry.edition?.body ?? w.revision ?? w.body,
          };
          if (token)
            return entry.token === token && (entry.until || 0) > Date.now()
              ? [content]
              : [];
          return [
            {
              ...content,
              work: w.id,
              art: entry.art,
              stamp: entry.stamp,
              featured: entry.featured,
              comments: (entry.comments || [])
                .filter((v) => id === "teacher" || v.approved || v.by === id)
                .map(({ by, ...v }) => ({ ...v, mine: by === id })),
              authorKey: createHash("sha256")
                .update(r.code + who.id)
                .digest("hex")
                .slice(0, 20),
              nominations: entry.nominations?.length || 0,
              nominated: entry.nominations?.includes(id),
              cid: c.id,
              kind: c.kind,
              label: entry.label,
              term: entry.term,
              cheers: entry.cheers.length,
              liked: entry.cheers.includes(id),
              line: entry.lines[id],
              mine: id === w.author,
              lines: Object.values(entry.lines).filter(Boolean),
            },
          ];
        }),
  );
}
export function view(r: Room, id: string, focus = "", library = false) {
  const summary = (c: Contest, person?: string) => ({
    ...spec.parse(c),
    id: c.id,
    stored: c.stored,
    seriesId: c.seriesId,
    lessonNo: c.lessonNo,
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
    awards:
      person &&
      !reveal(
        c,
        c.works.find((x) => x.author === person),
      )
        ? {}
        : person
          ? Object.fromEntries(
              c.works
                .filter((w) => w.author === person)
                .map((w) => [w.id, c.awards[w.id]]),
            )
          : c.awards,
    awardsExtra:
      person &&
      !reveal(
        c,
        c.works.find((x) => x.author === person),
      )
        ? {}
        : person
          ? { [person]: c.awardsExtra?.[person] }
          : c.awardsExtra,
    ranks: c.ranks.filter(
      (x) =>
        !person ||
        c.works.some(
          (w) => w.author === person && w.id === x.work && reveal(c, w),
        ),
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
        growth: measure(c, w),
        goalCheck: w.goalCheck,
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
      // Keep individual journal bodies out of routine teacher sync. Load only selected entries.
      journals:
        r.journals &&
        Object.fromEntries(
          Object.entries(r.journals).map(([sid, items]) => [
            sid,
            items.map(({ body, reply, ...j }) => ({
              ...j,
              body: "",
              reply: undefined,
              hasReply: !!reply,
            })),
          ]),
        ),
      contests: r.contests.map(
        ({ checkpoint, earlier, scratch, receipts, ...c }) =>
          !library && (c.stored || (!!focus && c.id !== focus && c.stage === 6))
            ? summary(c)
            : {
                points: checkpoint
                  ? [checkpoint, ...(earlier || [])].map(
                      (x) => x.savedAt || c.savedAt || 0,
                    )
                  : [],
                ...c,
                works: c.works.map((w) => ({
                  ...w,
                  proof:
                    c.stage >= 5
                      ? proof(
                          c,
                          w,
                          r.roster.find((s) => s.id === w.author),
                        )
                      : undefined,
                })),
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
    grade: r.grade,
    today: r.contests.find((x) => x.id === r.today && x.stage && !x.stored)?.id,
    notice: r.notice,
    journals: r.journals?.[id] ? { [id]: r.journals[id] } : undefined,
    books: r.books?.[id] ? { [id]: r.books[id] } : undefined,
    roster: [
      {
        id,
        name: s.name,
        logoutAt: s.logoutAt,
        bio: s.bio,
        goalText: s.goalText,
        editor: s.editor,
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
        const show = c.stage >= 5,
          scores = show && reveal(c, mine);
        const options = spec.parse(c);
        return {
          ...options,
          seriesId: c.seriesId,
          lessonNo: c.lessonNo,
          judges: [],
          scratch: Object.fromEntries(
            Object.entries(c.scratch || {}).filter(([k]) =>
              k.startsWith(id + "/"),
            ),
          ),
          bulletin: c.bulletin,
          signals: { [id]: c.signals?.[id] || {} },
          suspended: c.suspended,
          suspendedAt: c.suspendedAt,
          explanation: c.explanation,
          closeAt: c.closeAt,
          finalists: c.finalists ? [] : undefined,
          created: c.created,
          late: lateOpen(c, id) ? [id] : [],
          lateUntil: { [id]: c.lateUntil?.[id] || 0 },
          extraTime: { [id]: c.extraTime?.[id] || 0 },
          classTotal: c.reviews.filter((x) => x.by !== "teacher" && !x.invalid)
            .length,
          featured: c.featured,
          lesson: c.lesson,
          selectedEdit: c.selectedEdit,
          sharedEdits: { [id]: c.sharedEdits?.[id] },
          awardsExtra: scores ? { [id]: c.awardsExtra?.[id] } : {},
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
              ? [
                  {
                    ...w,
                    feedback: show ? w.feedback : undefined,
                    secondNote: show ? w.secondNote : undefined,
                    corrections: show ? w.corrections : undefined,
                    finalStamp: undefined,
                  },
                ]
              : w.approved &&
                  ((c.stage >= 2 &&
                    (tasks.includes(w.id) || w.id === c.featured)) ||
                    (scores && c.guide?.score !== "수정 후" && c.awards[w.id]))
                ? [
                    {
                      id: w.id,
                      title: w.title,
                      body: w.body,
                      picture: w.picture,
                      photos: w.photos,
                      paperPhotos: w.paperPhotos,
                      prompt: w.prompt,
                      extraPrompt: w.extraPrompt,
                      pen:
                        !c.anonymous || (scores && c.awards[w.id]) ? w.pen : "",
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
                      marks: scores ? v.marks : [],
                    },
                  ]
                : [],
          ),
          awards: scores
            ? c.guide?.score === "수정 후" && mine
              ? { [mine.id]: c.awards[mine.id] }
              : c.awards
            : {},
          ranks: scores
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
