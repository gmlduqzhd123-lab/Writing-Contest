export type Row = { label: string; max: number; teacher?: boolean };
export type Student = {
  id: string;
  name: string;
  pin: string;
  absent: boolean;
  session?: string;
  seen?: number;
  device?: string;
  help?: string;
  message?: string;
  observed?: string;
  consent?: boolean;
  bio?: string;
};
export type Work = {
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
  versions?: string[];
  avatar?: string;
  extraPrompt?: string;
  paper?: boolean;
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
  by: string;
  work: string;
  marks: number[];
  note: string;
  flag: string;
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
};
export type Contest = Options & {
  id: string;
  checkpoint?: Contest;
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
  late?: string[];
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
  awardsExtra?: Record<string, string>;
};
export type Room = {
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
  uploads?: string[];
  notice?: string;
  period?: string;
};
export type Score = {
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
    (c.end ? Math.ceil((c.end - Date.now()) / 1000) : c.remaining) +
      (c.extraTime?.[id] || 0),
  );
}
export function limits(c: Contest, w: Partial<Work>, id: string) {
  const issues: string[] = [];
  if (!c.end && !c.late?.includes(id)) issues.push("타이머 정지 중");
  else if (!timeLeft(c, id) && !c.late?.includes(id)) issues.push("시간 종료");
  if (!w.paper && c.mode !== modes[2] && !(w.picture && !w.body)) {
    const m = units(w.body || "");
    if (m.chars < c.words) issues.push(c.words - m.chars + "자 부족");
    if (m.lines < c.sentences) issues.push(c.sentences - m.lines + "문장 부족");
  }
  return issues;
}
export function grade(c: Contest): Score[] {
  const teacherOnly = c.judging === judging[4] || c.format === "감상 중심";
  const weight = teacherOnly
    ? 0
    : c.judging === judging[1]
      ? 100
      : c.method === methods[1]
        ? 70
        : c.weight;
  const results = c.works
    .filter((w) => w.approved)
    .map((w) => {
      const prior =
        c.finalists && !c.finalists.includes(w.id) ? c.preliminary : undefined;
      const tasks = prior
        ? Object.fromEntries(
            prior
              .filter((x) => x.work === w.id && !x.invalid)
              .map((v) => [v.by, [w.id]]),
          )
        : c.tasks;
      const expected = Object.keys(tasks).filter(
        (id) => id !== w.author && tasks[id].includes(w.id),
      );
      const valid = (
        prior
          ? [...prior, ...c.reviews.filter((x) => x.by === "teacher")]
          : c.reviews
      ).filter((r) => r.work === w.id && !r.invalid);
      const peers = valid.filter((r) => expected.includes(r.by));
      const master = valid.find((r) => r.by === "teacher");
      const pts = sum(peers.map((r) => r.points)),
        peer =
          (pts / Math.max(peers.length, 1) / Math.max(1, maximum(c))) * 100;
      const teacher = ((master?.points || 0) / maximum(c, true)) * 100;
      const original = c.method === "원본 합산";
      const possible = original
        ? expected.length * maximum(c) + (weight === 100 ? 0 : 200)
        : 100;
      const total =
        (original
          ? pts + (weight === 100 ? 0 : master?.points || 0)
          : (peer * weight) / 100 + (teacher * (100 - weight)) / 100) +
        (c.extras[w.id] || 0);
      return {
        work: w.id,
        peer: round(peer),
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
