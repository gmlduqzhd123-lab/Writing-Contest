export type Row = { label: string; max: number; teacher?: boolean };
export type Student = {
  id: string;
  name: string;
  pin: string;
  absent: boolean;
  session?: string;
  logoutAt?: number;
  leftAt?: number;
  saving?: boolean;
  seen?: number;
  device?: string;
  help?: string;
  helpAt?: number;
  readAt?: number;
  message?: string;
  observed?: string;
  observations?: { at: number; text: string; term: string }[];
  goalText?: string;
  editor?: boolean;
  consent?: boolean;
  bio?: string;
};
export type Work = {
  secondNote?: { text: string; at: number };
  recovered?: { body: string; title: string; at: number; images: string[] };
  id: string;
  author: string;
  title: string;
  pen: string;
  body: string;
  prompt: string;
  picture: string;
  submitted: boolean;
  approved: boolean;
  revision?: string;
  reflection?: string[];
  returnNote?: string;
  waived?: string;
  completedAt?: number;
  versions?: string[];
  avatar?: string;
  extraPrompt?: string;
  paper?: boolean;
  paperPhotos?: string[];
  handoff?: string;
  corrections?: {
    key: string;
    start: number;
    quote: string;
    kind: string;
    note: string;
    after?: string;
    checked?: boolean;
  }[];
  proof?: string;
  finalStamp?: string;
  finalAt?: number;
  batchId?: string;
  goalCheck?: { text: string; met: boolean };
  growth?: import("./round4").Growth;
  totals?: { chars: number; lines: number; reviews: number; revised?: boolean };
  teacherOnly?: boolean;
  feedback?: string;
  version?: number;
  photos?: string[];
  plan?: string[];
  drafts?: string[];
  activity?: number;
  applied?: string[];
  quotes?: string[];
};
export type Review = {
  quality?: string;
  seconds?: number;
  by: string;
  work: string;
  marks: number[];
  note: string;
  flag: string;
  request?: string;
  roundLabel?: string;
  batchId?: string;
  wasLocked?: boolean;
  hidden: boolean;
  invalid: boolean;
  points: number;
  ref?: string;
  locked?: boolean;
  approved?: boolean;
  history?: string[];
  report?: string;
  quote?: string;
  improve?: string;
};
export type Options = {
  guide?: import("./classwork").Guide;
  name: string;
  kind: number;
  mode: string;
  minutes: number;
  words: number;
  sentences: number;
  limit: number;
  rule: string;
  prompts: string[];
  rubric: Row[];
  judging: string;
  count: number;
  self: boolean;
  method: string;
  weight: number;
  judges: string[];
  start: string;
  bonus: number;
  reward: number;
  anonymous: boolean;
  blend?: boolean;
  policy?: string;
  approveNotes?: boolean;
  format?: string;
  goal?: number;
  purpose?: string;
  term?: string;
  support?: number;
  minNotes?: number;
  qualWeight?: number;
  tieRule?: string;
  planMinutes?: number;
  requireQuote?: boolean;
  requireImprove?: boolean;
  reflectionRequired?: boolean;
  requiredAnswers?: number[];
};
export type Contest = Options & {
  receipts?: Record<string, Work>;
  seriesId?: string;
  lessonNo?: number;
  id: string;
  checkpoint?: Contest;
  earlier?: Contest[];
  points?: number[];
  deferred?: string[];
  picks?: string[];
  summaryOnly?: boolean;
  scratch?: Record<string, { at: number; value: any }>;
  canUndo?: boolean;
  savedAt?: number;
  classTotal?: number;
  stage: number;
  end: number;
  remaining: number;
  works: Work[];
  tasks: Record<string, string[]>;
  reviews: Review[];
  awards: Record<string, string>;
  extras: Record<string, number>;
  log: string[];
  ranks: Score[];
  created: number;
  counts?: number[];
  votes?: Record<string, string>;
  pick?: string;
  closed?: boolean;
  suspended?: boolean;
  explanation?: string;
  closeAt?: number;
  late?: string[];
  lateUntil?: Record<string, number>;
  bulletin?: string;
  signals?: Record<
    string,
    {
      help?: string;
      helpAt?: number;
      message?: string;
      readAt?: number;
      noticeRead?: number;
    }
  >;
  messages?: { at: number; kind: string; text: string; sid?: string }[];
  fixedPeer?: number;
  qualifyingScores?: Score[];
  extraTime?: Record<string, number>;
  suspendedAt?: number;
  round?: number;
  finalists?: string[];
  preliminary?: Review[];
  sharedEdits?: Record<string, string>;
  selectedEdit?: string;
  featured?: string;
  lesson?: string;
  stored?: boolean;
  batch?: { id: string; count: number; stage: number; at: number };
  awardsExtra?: Record<string, string>;
};
export type Edition = {
  title: string;
  pen: string;
  body: string;
  stamp: string;
  at: number;
};
export type Room = {
  journals?: Record<string, import("./classwork").Journal[]>;
  books?: Record<string, import("./classwork").Shelf>;
  today?: string;
  publicationLog?: Record<string, { at: number; event: string }[]>;
  code: string;
  owner: string;
  name: string;
  grade: string;
  unit: string;
  roster: Student[];
  contests: Contest[];
  archived: boolean;
  expires: string;
  templates: Options[];
  favorites: string[];
  exhibits?: Record<
    string,
    {
      stamp: string;
      edition?: Edition;
      art?: string[];
      nominations?: string[];
      previous?: Edition[];
      label: string;
      term: string;
      featured?: boolean;
      comments?: import("./classwork").Comment[];
      cheers: string[];
      lines: Record<string, string>;
      token?: string;
      until?: number;
    }
  >;
  uploads?: string[];
  notice?: string;
  period?: string;
  phrases?: string[];
  keep?: number;
  mediaBytes?: Record<string, number>;
  autoAt?: number;
  uploadTimes?: Record<string, number>;
};
export type Score = {
  peerWeight?: number;
  bonusPoints?: number;
  work: string;
  peer: number;
  teacher: number;
  total: number;
  possible: number;
  percent: number;
  missing: number;
  received: number;
  rank: number;
};
export const stages = [
  "대회 준비",
  "글쓰기",
  "상호 심사",
  "교사 심사",
  "결과 확정",
  "시상식",
  "되돌아보기",
];
export const modes = ["웹 작성", "손글씨 촬영", "종이 활동지", "혼합"];
export const judging = [
  "혼합 심사",
  "전원 심사",
  "무작위 심사",
  "심사위원 심사",
  "교사 단독 심사",
];
export const methods = ["비율 합산", "원본 합산", "자유 설정"];
export const awards = [
  "대상",
  "최우수상",
  "우수상",
  "장려상",
  "성장상",
  "노력상",
  "상상력상",
  "감동상",
  "표현왕",
  "바른글씨상",
  "심사왕",
  "작가들이 뽑은 작가상",
];
export const questions = [
  "이번 대회에서 좋았던 점은 무엇인가요?",
  "어떤 점이 아쉬웠나요?",
  "다음 글쓰기에서 고치고 싶은 점은 무엇인가요?",
  "친구들의 글을 심사하며 무엇을 느꼈나요?",
  "한 줄 평에서 가장 많이 나온 의견은 무엇인가요?",
  "우수작이 좋은 평가를 받은 이유는 무엇일까요?",
];
export function units(s: string) {
  return {
    chars: Array.from(s.trim()).length,
    lines: s
      .trim()
      .split(/[.!?。？！]+[”’"']*\s*|\n+/)
      .filter((t) => t.trim()).length,
  };
}
export function sum(a: number[]) {
  return a.reduce((x, y) => x + y, 0);
}
export function round(n: number) {
  return Math.round(n * 100) / 100;
}
export function maximum(c: Options, t = false) {
  return t && c.method === "원본 합산"
    ? 200
    : sum(c.rubric.filter((r) => t || !r.teacher).map((r) => r.max));
}
export function allocate(
  c: Contest,
  ids: string[],
  shuffle = <T>(a: T[]) => a,
) {
  const tasks: Record<string, string[]> = {};
  const works = shuffle(
    c.works.filter(
      (w) => w.approved && (!c.finalists || c.finalists.includes(w.id)),
    ),
  );
  const judges =
    c.judging === judging[4]
      ? []
      : c.judging === judging[3]
        ? ids.filter((id) => c.judges.includes(id))
        : ids;
  if (c.judging === judging[2]) {
    // Circular offsets give equal coverage even when self-review is disabled.
    works.forEach((w, i) => {
      if (judges.includes(w.author))
        tasks[w.author] = Array.from(
          { length: Math.min(c.count, works.length - 1) },
          (_, k) => works[(i + k + 1) % works.length].id,
        ).concat(c.self ? [w.id] : []);
    });
  } else
    judges.forEach(
      (id) =>
        (tasks[id] = shuffle(
          works.filter((w) => c.self || id !== w.author).map((w) => w.id),
        )),
    );
  return tasks;
}
export function allowedReview(c: Contest, v: Review) {
  return !v.invalid && !v.hidden && (!c.approveNotes || v.approved);
}
export function timeLeft(c: Contest, id: string) {
  return Math.max(
    0,
    (c.end
      ? Math.ceil(
          (c.end -
            (c.suspendedAt && c.suspended ? c.suspendedAt : Date.now())) /
            1000,
        )
      : c.remaining) + (c.extraTime?.[id] || 0),
  );
}
export function lateOpen(c: Contest, id: string, now = Date.now()) {
  return (
    !!c.late?.includes(id) &&
    [1, 2, 3].includes(c.stage) &&
    !c.finalists &&
    (!c.lateUntil?.[id] ||
      c.lateUntil[id] > (c.suspended && c.suspendedAt ? c.suspendedAt : now))
  );
}
export function writingOpen(c: Contest, id: string) {
  return (
    !c.stored &&
    ((c.stage === 1 &&
      (!c.closeAt ||
        c.closeAt >
          (c.suspended && c.suspendedAt ? c.suspendedAt : Date.now()))) ||
      lateOpen(c, id))
  );
}
import { mission } from "./classwork";
export function limits(c: Contest, w: Partial<Work>, id: string) {
  const issues: string[] = [];
  if (!c.end && !lateOpen(c, id)) issues.push("타이머 정지 중");
  else if (!timeLeft(c, id) && !lateOpen(c, id)) issues.push("시간 종료");
  if (!w.paper && c.mode !== modes[2] && !(w.picture && !w.body)) {
    const m = units(w.body || "");
    issues.push(
      ...mission(c, w.body || "")
        .filter((x) => !x.manual && !x.ok)
        .map((x) => x.name),
    );
    if (m.chars < c.words) issues.push(c.words - m.chars + "자 부족");
    if (m.lines < c.sentences) issues.push(c.sentences - m.lines + "문장 부족");
  }
  return issues;
}
export function grade(c: Contest): Score[] {
  const teacherOnly = c.judging === judging[4] || c.format === "감상 중심";
  const baseWeight = teacherOnly
    ? 0
    : c.judging === judging[1]
      ? 100
      : c.method === methods[1]
        ? (c.fixedPeer ?? 70)
        : c.weight;
  if (friendly(c)) return [];
  const results = c.works
    .filter((w) => w.approved)
    .map((w) => {
      const prior =
        c.finalists && !c.finalists.includes(w.id) ? c.preliminary : undefined;
      const frozen = prior && c.qualifyingScores?.find((s) => s.work === w.id);
      if (frozen) return { ...frozen };
      const weight = w.teacherOnly
        ? 0
        : prior
          ? (c.qualWeight ?? 100)
          : baseWeight;
      const tasks = prior
        ? Object.fromEntries(
            prior
              .filter((x) => x.work === w.id && !x.invalid)
              .map((v) => [v.by, [w.id]]),
          )
        : c.tasks;
      const expected = Object.keys(tasks).filter(
        (id) => id !== "teacher" && id !== w.author && tasks[id].includes(w.id),
      );
      const valid = (prior || c.reviews).filter(
        (r) => r.work === w.id && !r.invalid,
      );
      const peers = valid.filter((r) => expected.includes(r.by));
      const master = valid.find((r) => r.by === "teacher");
      const pts = sum(peers.map((r) => r.points)),
        peer =
          (pts / Math.max(peers.length, 1) / Math.max(1, maximum(c))) * 100;
      const teacher = ((master?.points || 0) / maximum(c, true)) * 100;
      const original =
        !prior &&
        c.method === "원본 합산" &&
        c.fixedPeer === undefined &&
        !w.teacherOnly;
      const possible = original
        ? expected.length * maximum(c) + (weight === 100 ? 0 : 200)
        : 100;
      const total =
        (original
          ? pts + (weight === 100 ? 0 : master?.points || 0)
          : (peer * weight) / 100 + (teacher * (100 - weight)) / 100) +
        (prior ? 0 : c.extras[w.id] || 0);
      return {
        work: w.id,
        peer: round(peer),
        peerWeight: original
          ? round((100 * expected.length * maximum(c)) / Math.max(1, possible))
          : weight,
        bonusPoints: prior ? 0 : c.extras[w.id] || 0,
        teacher: round(teacher),
        total: round(total),
        possible,
        percent: round((total * 100) / Math.max(1, possible)),
        rank: 0,
        received: peers.length,
        missing:
          (weight > 0 ? Math.max(1, expected.length) - peers.length : 0) +
          (!master && weight < 100 ? 1 : 0),
      };
    })
    .sort(
      (a, b) =>
        Number(!!c.finalists?.includes(b.work)) -
          Number(!!c.finalists?.includes(a.work)) || b.percent - a.percent,
    );
  results.forEach(
    (r, i) =>
      (r.rank =
        i &&
        c.finalists?.includes(r.work) ===
          c.finalists?.includes(results[i - 1].work) &&
        r.percent === results[i - 1].percent
          ? results[i - 1].rank
          : i + 1),
  );
  return results;
}
export function suggestions(c: Contest) {
  return Object.fromEntries(
    grade(c)
      .filter(
        (x) => x.rank <= 10 && (!c.finalists || c.finalists.includes(x.work)),
      )
      .map((x) => [
        x.work,
        awards[x.rank === 1 ? 0 : x.rank <= 3 ? 1 : x.rank <= 6 ? 2 : 3],
      ]),
  );
}
export function left(c: Contest) {
  return c.end
    ? Math.max(0, Math.ceil((c.end - Date.now()) / 1000))
    : c.remaining;
}
export const timeText = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");

export const friendly = (c: Options) =>
  c.purpose === "감상 나눔" ||
  (c.purpose === "성장" && c.format === "감상 중심");
export const allNotes = (c: Contest): Review[] => [
  ...(c.preliminary || []),
  ...c.reviews,
];
export function reviewGroup(c: Contest, v: Review) {
  if (c.works.find((w) => w.id === v.work)?.author === v.by) return "자기 평가";
  if (
    v.report ||
    v.hidden ||
    v.invalid ||
    v.request ||
    v.flag?.includes("표현 확인")
  )
    return "우선 확인";
  if (v.flag || v.note.trim().length < 5) return "확인 권장";
  return "일반";
}
export function pending(c: Contest) {
  const notes = allNotes(c).filter(
    (x) =>
      x.by !== "teacher" &&
      c.works.some((w) => w.id === x.work && w.author !== x.by && w.approved),
  );
  const need = notes.filter(
    (x) =>
      x.report || (!x.invalid && !x.hidden && c.approveNotes && !x.approved),
  );
  const gaps = c.works.filter(
    (w) =>
      w.approved &&
      !w.teacherOnly &&
      c.judging !== judging[4] &&
      notes.filter((x) => x.work === w.id && allowedReview(c, x)).length <
        (c.minNotes ?? 1),
  );
  const missing = Object.entries(c.tasks).flatMap(([id, keys]) =>
    keys
      .filter(
        (k) =>
          !c.reviews.some((x) => x.by === id && x.work === k && !x.invalid),
      )
      .map((work) => ({ id, work })),
  );
  return { need, gaps, missing };
}
export function qualify(c: Contest) {
  const results = grade({
    ...c,
    weight: c.qualWeight ?? 100,
    method: methods[0],
    judging: judging[2],
    finalists: undefined,
    extras: {},
  });
  const n = Math.max(2, Math.ceil(results.length / 3));
  return {
    results,
    n,
    selected: results
      .filter((x) => x.percent >= results[n - 1]?.percent)
      .map((x) => x.work),
  };
}
// Keep finished sheets and existing readers. Fill uncovered works before moving open tasks.
export function balanced(c: Contest, r: Room) {
  const valid = c.works.filter(
    (w) =>
      w.approved &&
      !w.teacherOnly &&
      (!c.finalists || c.finalists.includes(w.id)),
  );
  const active = r.roster
    .filter(
      (s) =>
        !s.absent &&
        (c.finalists || valid.some((w) => w.author === s.id)) &&
        (c.judging !== judging[3] || c.judges.includes(s.id)),
    )
    .map((s) => s.id);
  const result: Record<string, string[]> = {};
  if (c.judging === judging[4]) return result;
  const fixed = (id: string, key: string) =>
    c.reviews.some((v) => v.by === id && v.work === key && !v.invalid);
  for (const id of new Set([...Object.keys(c.tasks), ...active])) {
    result[id] = (c.tasks[id] || []).filter(
      (key) =>
        valid.some((w) => w.id === key) &&
        (active.includes(id) || fixed(id, key)),
    );
  }
  const sorted = () =>
    [...active].sort((a, b) => result[a].length - result[b].length);
  for (const w of valid) {
    const already = Object.keys(result).filter(
      (id) => id !== w.author && result[id].includes(w.id),
    );
    const open = sorted().filter(
      (id) => id !== w.author && !already.includes(id),
    );
    const quota =
      c.judging === judging[2] && !c.finalists
        ? c.count
        : already.length + open.length;
    for (const id of open.slice(0, Math.max(0, quota - already.length)))
      result[id].push(w.id);
    if (
      c.self &&
      !c.finalists &&
      active.includes(w.author) &&
      !result[w.author].includes(w.id)
    )
      result[w.author].push(w.id);
  }
  for (let i = 0; i < valid.length * active.length; i++) {
    let moved = false;
    const order = sorted();
    for (const lo of order) {
      for (const hi of [...order].reverse()) {
        if (result[hi].length - result[lo].length < 2) break;
        const k = result[hi].find(
          (k) =>
            !fixed(hi, k) &&
            !result[lo].includes(k) &&
            valid.some((w) => w.id === k && w.author !== lo && w.author !== hi),
        );
        if (k) {
          result[hi] = result[hi].filter((x) => x !== k);
          result[lo].push(k);
          moved = true;
          break;
        }
      }
      if (moved) break;
    }
    if (!moved) break;
  }
  return result;
}
