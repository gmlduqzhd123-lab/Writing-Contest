import {
  grade,
  maximum,
  judging,
  pending,
  allNotes,
  lateOpen,
  units,
  type Contest,
  type Work,
  type Room,
  type Options,
} from "./model";
export function fairness(c: Contest) {
  const rows = grade(c).map((x) => {
    const w = c.works.find((w) => w.id === x.work)!;
    const raw =
      c.method === "원본 합산" && c.fixedPeer === undefined && !w.teacherOnly;
    const peer =
      w.teacherOnly || c.judging === judging[4] || c.format === "감상 중심"
        ? 0
        : c.judging === judging[1]
          ? 100
          : raw
            ? (100 * x.received * maximum(c)) / Math.max(1, x.possible)
            : c.finalists && !c.finalists.includes(w.id)
              ? (c.qualWeight ?? 100)
              : (c.fixedPeer ?? c.weight);
    return {
      ...x,
      w,
      peerWeight: x.peerWeight ?? Math.round(peer * 100) / 100,
      raw,
    };
  });
  const mixed =
    new Set(rows.filter((x) => x.raw && !x.missing).map((x) => x.received))
      .size > 1;
  return { rows, mixed };
}

export function remainingSteps(
  c: Contest,
  w?: Work,
  answers = w?.reflection || [],
  text = w?.revision || "",
) {
  const reasons: string[] = [];
  if (w?.waived) return reasons;
  if (c.requiredAnswers?.length) {
    for (const i of c.requiredAnswers)
      if (!answers[i]?.trim()) reasons.push(i + 1 + "번 질문에 답하기");
  } else if (!answers.some((a) => a.trim()))
    reasons.push("질문 하나 이상 답하기");
  if (
    (c.reflectionRequired || w?.returnNote) &&
    (!text.trim() ||
      text.replace(/\s/g, "") === w?.body.replace(/\s/g, "") ||
      (w?.returnNote && text.trim() === w.revision?.trim()))
  )
    reasons.push("원문을 고쳐 쓰기");
  return reasons;
}
export const completed = (c: Contest, w?: Work) =>
  !!w && (!!w.waived || (!w.returnNote && !remainingSteps(c, w).length));
export function closing(r: Room, c: Contest) {
  const active = r.roster.filter((s) => !s.absent),
    p = pending(c);
  const missing = active.filter(
    (s) => !c.works.some((w) => w.author === s.id && w.submitted),
  );
  const waiting = active.filter(
    (s) => s.saving && s.seen && Date.now() - s.seen < 135000,
  );
  const hands = active.filter((s) => c.signals?.[s.id]?.help);
  const need = c.works.filter(
    (w) =>
      w.approved && active.some((s) => s.id === w.author) && !completed(c, w),
  );
  const reports = allNotes(c).filter((v) => v.report);
  const proofs = c.works.filter(
    (w) =>
      w.approved &&
      active.some((s) => s.id === w.author && s.consent) &&
      (!w.finalStamp || (w.proof && w.proof !== w.finalStamp)),
  );
  return {
    missing,
    waiting,
    hands,
    need,
    reports,
    proofs,
    pending: p.need.filter((v) => !v.report),
    reviews: p.missing,
  };
}

import { durations } from "./lessons";
export function recommend(o: Options, r: Room, seconds = 0) {
  const n = r.roster.filter((s) => !s.absent).length;
  const [, writing, reading, , cap] =
    durations.find((x) => x[0] === o.planMinutes) || durations[1];
  const age = parseInt(r.grade) || 5;
  const pace =
    seconds > 0
      ? seconds
      : Math.ceil(60 + o.words * (age < 3 ? 0.9 : age < 5 ? 0.5 : 0.3));
  const count = Math.min(
    Math.max(0, n - 1),
    cap,
    Math.floor((reading * 60) / pace),
  );
  return { count, pace, reading, writing };
}
export function ordered(r: Room) {
  const priority = (x: Contest) =>
    x.stored
      ? 4
      : r.today === x.id
        ? 0
        : x.stage > 0 && x.stage < 5
          ? 1
          : x.stage === 0
            ? 2
            : 3;
  return [...r.contests].sort(
    (a, b) =>
      priority(a) - priority(b) ||
      (!a.stage && !b.stage ? (a.start || "").localeCompare(b.start || "") : 0),
  );
}

export function measure(c: Contest, w: Work) {
  const body = w.revision || w.body,
    words = body
      .trim()
      .split(/\s+/)
      .map((x) => x.replace(/[^\p{L}\p{N}]/gu, ""))
      .filter(Boolean);
  const notes = allNotes(c).filter(
    (v) => v.by === w.author && !v.invalid && v.work !== w.id,
  );
  const fixes = w.corrections || [];
  return {
    ...units(body),
    paragraphs: body.split(/\n+/).filter((x) => x.trim()).length,
    variety: words.length
      ? Math.round((100 * new Set(words).size) / words.length)
      : 0,
    details: words.filter((x) =>
      /[0-9]|냄새|향기|소리|처럼|같이|느낌|빛깔|예를|예컨대|예시|때문|따뜻|차갑|반짝/.test(
        x,
      ),
    ).length,
    revisions:
      w.versions?.length || Number(!!w.revision && w.revision !== w.body),
    fixes: fixes.length,
    applied: fixes.filter((x) => x.after).length,
    patterns: ["맞춤법", "표현", "구성", "내용"].map(
      (k) => fixes.filter((x) => x.kind === k).length,
    ),
    notes: notes.length,
    specific: notes.filter((v) => v.quote || v.improve).length,
    rated: notes.filter((v) => v.quality).length,
    good: notes.filter((v) => v.quality && v.quality !== "예를 더 들어 보세요")
      .length,
  };
}
export type Growth = ReturnType<typeof measure>;
export function growthRecord(rows: any[]) {
  const a = rows
    .slice()
    .sort((a, b) => a.t.created - b.t.created)
    .map(({ t, w }) => w.growth || measure(t, w));
  if (!a.length) return [];
  const total = (k: string, list = a) => list.reduce((n, v) => n + v[k], 0),
    avg = (k: string, list = a) =>
      Math.round((total(k, list) / list.length) * 10) / 10;
  const before = a.slice(0, Math.ceil(a.length / 2)),
    after = a.slice(-Math.max(1, Math.floor(a.length / 2)));
  const goals = rows.flatMap((x) => (x.w.goalCheck ? [x.w.goalCheck] : []));
  const ratio = (n, d) =>
    d ? n + "/" + d + " (" + Math.round((100 * n) / d) + "%)" : "기록 전";
  return [
    "작품당 평균 · " +
      avg("chars") +
      "자 · " +
      avg("lines") +
      "문장 · " +
      avg("paragraphs") +
      "문단",
    ...(a.length > 1
      ? [
          "앞 " +
            before.length +
            "편 → 최근 " +
            after.length +
            "편 · " +
            avg("chars", before) +
            " → " +
            avg("chars", after) +
            "자 · " +
            avg("lines", before) +
            " → " +
            avg("lines", after) +
            "문장 · " +
            avg("paragraphs", before) +
            " → " +
            avg("paragraphs", after) +
            "문단",
        ]
      : []),
    "서로 다른 어절 비율 " +
      avg("variety") +
      "% · 숫자·감각·예시 표현 편당 " +
      avg("details") +
      "개",
    "저장한 수정본 " +
      total("revisions") +
      "개 · 첨삭 반영 " +
      ratio(total("applied"), total("fixes")),
    "첨삭 유형 · " +
      ["맞춤법", "표현", "구성", "내용"]
        .map((k, i) => k + " " + a.reduce((n, v) => n + v.patterns[i], 0))
        .join(" · "),
    "근거 또는 제안이 있는 심사평 " +
      ratio(total("specific"), total("notes")) +
      " · 교사의 긍정 평가 " +
      ratio(total("good"), total("rated")),
    "개인 목표 달성 · 자기 점검 " +
      ratio(goals.filter((g) => g.met).length, goals.length),
    "어절과 표현은 띄어쓰기 및 예시 낱말에 따른 참고 수치입니다. 문단 구성과 표현은 작품을 함께 읽으며 확인하세요.",
  ];
}
