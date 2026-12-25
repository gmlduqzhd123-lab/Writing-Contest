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

test("return and re-open: every visible task has a real work; preserve completed marks", () => {
  const { r, c, t, start, review, adv, student } = make(30, "기본 심사");
  start();
  const id = r.roster[0].id,
    [first, k] = c.tasks[id];
  review(id, first);
  t("back", { stage: 2 });
  t("approve", { work: k, refuse: true });
  adv();
  expect(c.reviews.length).toBe(1);
  r.roster.forEach((p, i) => {
    const v = student(i);
    expect(
      (v.tasks[p.id] || []).every((x) => v.works.some((w) => w.id === x)),
    ).toBe(true);
  });
  expect(Object.values(c.tasks).flat()).not.toContain(k);
});
test("teacher cannot lock incomplete peer reviews silently", () => {
  const { start, adv } = make(30, "기본 심사");
  start();
  expect(adv).toThrow(/심사/);
});
test("partial grading cannot decide a finalist; keep qualifying notes", () => {
  const { c, start, adv, peers, teacher, t, student } = make(6, "예선·결선");
  start();
  peers((i) => 10 - i);
  teacher(c.works[3], 10);
  t("finalRound");
  expect(c.finalists).toEqual(c.works.slice(0, 2).map((w) => w.id));
  peers();
  adv();
  c.works.forEach((w) => teacher(w));
  adv();
  adv();
  expect(student(2).reviews.filter((x) => x.by === "peer")).toHaveLength(5);
});
test("teacher-inclusive preliminary requires all scores", () => {
  const { c, start, peers, teacher, t } = make(6, "예선·결선", {
    qualWeight: 50,
  });
  start();
  peers();
  teacher(c.works[0]);
  expect(() => t("finalRound")).toThrow(/교사/);
});
test("keep active assignments, restore a returning reader and balance", () => {
  const { r, c, t, start } = make(30, "기본 심사");
  start();
  const sid = r.roster[2].id;
  const before = structuredClone(c.tasks);
  t("rebalance");
  expect(c.tasks).toEqual(before);
  t("roster", { sid, op: "absent" });
  expect(c.tasks[sid]).toHaveLength(0);
  t("roster", { sid, op: "absent" });
  expect(Object.values(c.tasks).every((v) => v.length === 5)).toBe(true);
});
test("late teacher-only approval after peer close", () => {
  const { r, c, start, peers, t, adv, write, teacher } = make(10, "기본 심사");
  start(9);
  peers();
  adv();
  t("late", { sid: r.roster[9].id });
  write(9);
  t("approve", { all: true, teacherOnly: true });
  expect(Object.values(c.tasks).flat().length).toBe(45);
  c.works.forEach((w) => teacher(w));
  adv();
  expect(c.ranks.find((x) => x.work === c.works[9].id)?.percent).toBe(90);
});
test("5 minutes start now even after expiry", () => {
  const { c, t, r } = make();
  c.end = Date.now() - 180000;
  const sid = r.roster[0].id;
  t("extend", { sid });
  expect(timeLeft(c, sid)).toBeGreaterThanOrEqual(299);
});
test("scoreless feedback needs no prize or score, no spurious score flags", () => {
  const { c, start, peers, adv, student } = make(6, "감상 중심", {
    purpose: "감상 나눔",
  });
  start();
  peers();
  expect(c.reviews.filter((x) => x.flag.includes("점수"))).toHaveLength(0);
  adv();
  expect(c.stage).toBe(6);
  expect(c.ranks).toHaveLength(0);
  expect(student(0).reviews.filter((x) => x.by === "peer")).toHaveLength(3);
});
test("guard pending notes; approve reviewed safe batch and archive history", () => {
  const { c, start, peers, adv, teacher, t, student } = make(4, "기본 심사", {
    approveNotes: true,
  });
  start();
  peers();
  adv();
  c.works.forEach((w) => teacher(w));
  adv();
  expect(adv).toThrow(/승인/);
  t("publishBatch", {
    refs: c.reviews
      .filter((x) => x.by !== "teacher")
      .map((x) => [x.by, x.work]),
  });
  adv();
  adv();
  t("storeContest");
  expect(student(0).ranks).toHaveLength(1);
  expect(student(0).stored).toBe(true);
});

import { divide, combine, diffParts, applyParts } from "../lib/parts";
test("separate drafts and restore points survive real JSON transport", () => {
  const { r, c, start, adv, s, peers, t } = make(10, "기본 심사");
  start();
  const id = r.roster[1].id,
    work = c.tasks[id][0];
  s(id, "scratch", { work, value: { note: "첫 메모" } });
  const before = structuredClone(divide(r));
  s(id, "scratch", { work, value: { note: "수정한 메모" } });
  const patch = diffParts(before, divide(r));
  expect(Object.keys(patch).filter((k) => k.includes("scratch:"))).toHaveLength(
    1,
  );
  expect(Object.keys(patch).some((k) => k.endsWith(":c"))).toBe(false);
  expect(
    combine(applyParts(before, patch)).contests[0].scratch[id + "/" + work]
      .value.note,
  ).toBe("수정한 메모");
  peers();
  adv();
  expect(c.earlier).toHaveLength(1);
  const rebuilt = combine(JSON.parse(JSON.stringify(divide(r))));
  expect(rebuilt.contests[0].earlier.length).toBe(1);
  expect(view(rebuilt, "teacher").contests[0].points).toHaveLength(2);
  t("undo", { index: 1 });
  expect(c.stage).toBe(1);
  t("undo");
  expect(c.stage).toBe(3);
  expect(c.reviews).toHaveLength(50);
});
test("growth requires revision without awards, dated private notes and student goal", () => {
  const { r, c, t, s, adv, start, peers, teacher, student } = make(
    3,
    "기본 심사",
    { purpose: "성장", reflectionRequired: true, term: "가을" },
  );
  start();
  peers();
  adv();
  c.works.forEach((w) => teacher(w));
  adv();
  expect(c.stage).toBe(6);
  expect(Object.keys(c.awards)).toHaveLength(0);
  expect(() => t("storeContest")).toThrow(/고쳐쓰기/);
  for (const p of r.roster)
    s(p.id, "reflect", {
      text: "새로 쓴 문장입니다.",
      answers: ["좋아요", "", "", "", "", ""],
    });
  const sid = r.roster[0].id;
  s(sid, "goalText", { text: "대화 넣기" });
  for (const text of ["첫 기록", "두 번째"]) t("observe", { sid, text });
  expect(r.roster[0].observations).toHaveLength(2);
  expect(JSON.stringify(view(r, sid))).not.toContain("첫 기록");
  t("storeContest");
  expect(student(0).summaryOnly).toBe(true);
});
test("unsafe or rewritten opinions cannot slip into bulk approval", () => {
  const { c, t, s, start, peers, review } = make(4, "기본 심사", {
    approveNotes: true,
  });
  start();
  peers();
  const v = c.reviews[0],
    item = { work: v.work, by: v.by };
  expect(() =>
    t("publishBatch", { refs: [[v.by, v.work, false, "이전 문구"]] }),
  ).toThrow();
  t("moderate", { ...item, rewrite: "예시를 더해 주세요." });
  expect(() => t("publishBatch", { refs: [[v.by, v.work]] })).toThrow();
  expect(() => review(v.by, v.work, 9)).toThrow(/같은 의견/);
  s(v.by, "review", {
    work: v.work,
    note: "마지막 장면의 소리를 표현한 점이 좋아요",
    marks: Array(5).fill(9),
  });
  const again = c.reviews.find((x) => x.work === v.work && x.by === v.by);
  expect(again?.invalid).toBe(false);
  expect(again?.approved).toBe(false);
  expect(() => s(v.by, "publishBatch", { refs: [[v.by, v.work]] })).toThrow();
});
test("tie selection and separately weighted final", () => {
  const { c, start, peers, t, adv, teacher } = make(6, "예선·결선", {
    tieRule: "교사 선택",
    weight: 60,
  });
  start();
  peers((i) => (i === 0 ? 10 : 8));
  expect(() =>
    t("finalRound", { picks: c.works.slice(1, 3).map((w) => w.id) }),
  ).toThrow();
  t("finalRound", { picks: c.works.slice(0, 2).map((w) => w.id) });
  peers();
  adv();
  c.works.slice(0, 2).forEach((w) => teacher(w));
  adv();
  expect(c.ranks[0].percent).toBe(84);
});
test("extension preserved when pausing after expiry", () => {
  const { r, c, t } = make();
  const sid = r.roster[0].id;
  c.end = Date.now() - 180000;
  t("extend", { sid });
  t("clock");
  expect(timeLeft(c, sid)).toBeLessThanOrEqual(300);
  expect(timeLeft(c, sid)).toBeGreaterThan(298);
});
