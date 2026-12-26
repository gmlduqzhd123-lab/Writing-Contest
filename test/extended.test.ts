import { test, expect } from "vitest";
import { newContest, roster, mutate, view } from "../lib/engine";
import { timeLeft } from "../lib/model";
import { preset } from "../lib/catalog";
import { formatOptions } from "../lib/lessons";
function make(n = 30, mode = "", o = {}) {
  const c = newContest({
    ...preset(),
    ...(mode ? formatOptions(mode) : {}),
    ...o,
  } as any);
  const r: import("../lib/model").Room = {
    owner: "teacher",
    code: "123456",
    name: "test",
    unit: "칸",
    grade: "5",
    roster: roster(Array(n).fill("")),
    contests: [c],
    archived: false,
    expires: "",
    templates: [],
    favorites: [],
  };
  const t = (a, b = {}) => mutate(r, "teacher", { action: a, cid: c.id, ...b });
  const s = (id, a, b = {}) => mutate(r, id, { action: a, cid: c.id, ...b });
  const adv = () => t("next", { stage: c.stage });
  adv();
  const write = (i) =>
    s(r.roster[i].id, "submit", {
      pen: "작가" + i,
      prompt: c.prompts[0],
      title: "제목" + i,
      body: "첫 번째 문장. 두 번째 문장.",
    });
  const start = (m = n) => {
    for (let i = 0; i < m; i++) write(i);
    t("approve", { all: true });
    adv();
  };
  const teacher = (w, p = 9) =>
    t("review", {
      work: w.id,
      marks: Array(5).fill(p),
      note: "선생님 의견" + w.title,
    });
  const review = (id, k, p = 8) =>
    s(id, "review", {
      work: k,
      marks: Array(5).fill(p),
      note: "친구 의견" + c.works.findIndex((w) => w.id === k),
      seconds: 60,
    });
  const peers = (get = (i) => 8) => {
    for (const [id, tasks] of Object.entries(c.tasks))
      for (const k of tasks)
        review(id, k, get(c.works.findIndex((w) => w.id === k)));
  };
  return {
    r,
    c,
    t,
    s,
    adv,
    start,
    write,
    teacher,
    review,
    peers,
    student: (i) => view(r, r.roster[i].id).contests[0],
  };
}

import { qualify, grade, writingOpen, modes, lateOpen } from "../lib/model";
import { proof, showcase } from "../lib/engine";
import { program } from "../lib/program";

import { fairness, completed, closing } from "../lib/round4";
function finished(extra = {}) {
  const x = make(3, "기본 심사", { purpose: "성장", ...extra });
  x.start();
  x.peers();
  x.adv();
  x.c.works.forEach((w) => x.teacher(w));
  x.adv();
  return x;
}
import { divide, combine } from "../lib/parts";
import { syllabus, mission, vocabulary, makeRubric } from "../lib/classwork";
import { extract, mentor } from "../lib/mentor";
test("수업별 글감, 쓰기 조건과 수업 자료 주소", () => {
  expect(syllabus).toHaveLength(30);
  for (const x of syllabus) {
    const c = newContest({
      ...preset(x.kind),
      prompts: x.prompts,
      rubric: makeRubric(x.kind, x.band, x.target),
      guide: { standard: x.standard, target: x.target },
    });
    expect(c.prompts).toHaveLength(5);
  }
  expect(() => make(2, "", { guide: { link: "data:text/plain,x" } })).toThrow();
  expect(() => make(2, "", { words: 50, guide: { maximum: 40 } })).toThrow();
  const { c, write } = make(2, "", {
    words: 0,
    sentences: 0,
    policy: "엄격형",
    guide: {
      dialogue: true,
      words: "여름:2,바다",
      avoid: "매우",
      paragraphs: 2,
      checks: "내 경험 담기",
    },
  });
  expect(() => write(0)).toThrow();
  expect(
    mission(c, "여름 바다다.\n“여름이 좋아.”")
      .filter((x) => !x.ok)
      .map((x) => x.name),
  ).toEqual(["내 경험 담기"]);
});
test("일상 기록과 개인 작품집은 작성자와 교사에게만 보임", () => {
  const { t, s, r } = make(3),
    [a, b] = r.roster.map((x) => x.id);
  const p = {
    body: "비 오는 날",
    title: "우산",
    revision: 0,
    genre: "감사 일기",
    date: "2026-09-03",
  };
  s(a, "journal", p);
  const j = r.journals![a][0],
    entry = j.key;
  s(a, "shelf", {
    shelf: { title: "책", theme: 2, subtitle: "", order: [entry] },
  });
  expect(() =>
    s(b, "shelf", {
      shelf: { title: "책", theme: 2, subtitle: "", order: [entry] },
    }),
  ).toThrow();
  expect(() => s(a, "journal", { ...p, key: entry })).toThrow();
  expect(() =>
    s(b, "journalReply", { sid: a, entry, revision: 1, text: "답장" }),
  ).toThrow();
  t("journalReply", {
    sid: a,
    entry,
    revision: 1,
    text: "다음 이야기가 궁금해요.",
  });
  const room = combine(divide(r)) as any;
  expect(view(room, a).journals![a][0].reply).toContain("이야기");
  expect(view(room, b).journals).toBeUndefined();
  expect(view(room, b).books).toBeUndefined();
  expect(room.books[a].order).toEqual([entry]);
});
test("재첨삭과 점수 표시 설정이 일반 화면과 보관 화면 모두에 적용됨", () => {
  const { r, s, c, t, student } = finished({ guide: { score: "수정 후" } });
  const w = c.works[0],
    work = w.id,
    by = w.author;
  expect(c.stage).toBe(6);
  expect(student(0).ranks).toHaveLength(0);
  expect(
    student(0)
      .reviews.filter((v) => v.by === "teacher")
      .every((v) => !v.marks.length),
  ).toBe(true);
  const revise = (text) =>
    s(by, "reflect", { text, answers: ["봄", "", "", "", "", ""] });
  revise("친구가 불러서 뛰어갔다.");
  expect(student(0).ranks).toHaveLength(1);
  t("secondNote", { work, current: w.revision, text: "무슨 말을 했나요?" });
  expect(
    student(0).works.find((x) => x.id === work)?.secondNote?.text,
  ).toContain("무슨");
  t("scoreRelease", { score: "교사만" });
  expect(student(0).ranks).toHaveLength(0);
  expect(view(r, by, "other").contests[0].ranks).toHaveLength(0);
  expect(() => s(by, "scoreRelease", { score: "공개" })).toThrow();
  revise("친구가 함께 놀자고 해서 달려갔다.");
  expect(w.secondNote).toBeUndefined();
  expect(() =>
    t("secondNote", { work, current: "지난 글", text: "질문" }),
  ).toThrow();
});
test("문학관 감상은 승인 전 비공개, 수정하면 재승인, 새 전시본으로 이월하지 않음", () => {
  const { r, c, t, s } = finished(),
    w = c.works[0],
    work = w.id,
    sid = w.author,
    b = r.roster[1].id;
  t("consent", { sid, value: true });
  const stamp = proof(c, w, r.roster[0]);
  t("proof", { work, proof: stamp });
  t("exhibit", { work, proof: stamp, label: "우리 반 작품" });
  const items = (by: string) => showcase(r, by)[0] as any;
  s(b, "bookComment", { work, stamp, text: "감격스러운 글입니다." });
  expect(items(sid).comments).toHaveLength(0);
  const comment = items("teacher").comments[0].id;
  t("moderateComment", { stamp, work, comment, publish: true });
  expect(items(sid).comments).toHaveLength(1);
  expect(items(sid).comments[0].by).toBeUndefined();
  t("spotlight", { work, stamp });
  expect(items(sid).featured).toBe(true);
  s(b, "bookComment", { work, stamp, text: "수정한 댓글" });
  expect(items(sid).comments).toHaveLength(0);
  expect(() =>
    t("moderateComment", { stamp, work, comment, publish: true }),
  ).toThrow();
  s(sid, "reflect", {
    text: "바다로 가고 싶다.",
    answers: ["봄", "", "", "", "", ""],
  });
  t("proof", { work, proof: proof(c, w, r.roster[0]), replace: true });
  expect(items("teacher").comments).toHaveLength(0);
  expect(() =>
    s(b, "bookComment", { work, stamp, text: "오래된 글" }),
  ).toThrow();
});
test("표현 분석과 코치는 본문에서 근거를 찾고 질문만 전달", () => {
  const body = "먼저 재료를 준비한다. 먼저 재료를 준비한다.";
  expect(vocabulary(body).pairs[0][1]).toBe(2);
  expect(extract(body).id).toBe(4);
  const v = mentor({ kind: 1 }, body, "2", 5);
  expect(v.draft).toContain("먼저 재료를 준비한다");
  expect(v.question).toMatch(/\?$/);
});

import { signature } from "../lib/recovery";
test("복원 미리보기는 서버의 필드 순서에 무관하고 글과 공지 변경에는 무효화됨", () => {
  const { r } = finished();
  const db = JSON.parse(
    JSON.stringify(r, (_, x) =>
      x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.entries(x).reverse())
        : x,
    ),
  );
  const initial = signature(r);
  expect(signature(db) === initial).toBe(true);
  db.roster[0].saving = true;
  db.roster[0].seen = 123456789;
  db.contests[0].reviews.reverse();
  expect(signature(db) === initial).toBe(true);
  db.contests[0].works[0].body += "한 글자";
  expect(signature(db) === initial).toBe(false);
  const other = structuredClone(r);
  other.notice = "다음 활동";
  expect(signature(other) === initial).toBe(false);
  const moved = structuredClone(r);
  moved.contests[0].works.reverse();
  expect(signature(moved) === initial).toBe(false);
});
