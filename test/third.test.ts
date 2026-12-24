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
test.each([70, 100])(
  "non-finalist retains qualifying result at %i%% peer weight",
  (qualWeight) => {
    const { c, t, teacher, peers, start } = make(6, "예선·결선", {
      qualWeight,
    });
    start();
    peers((i) => [10, 10, 8, 6, 4, 2][i]);
    c.works.forEach((w, i) => teacher(w, [10, 9, 4, 8, 3, 2][i]));
    const before = qualify(c);
    t("finalRound");
    peers();
    c.works
      .filter((w) => c.finalists?.includes(w.id))
      .forEach((w) => teacher(w));
    for (const old of before.results.filter(
      (s) => !before.selected.includes(s.work),
    )) {
      const score = grade(c).find((x) => x.work === old.work);
      expect(score?.received).toBe(5);
      expect(score?.percent).toBe(old.percent);
      expect(
        grade({ ...c, qualifyingScores: undefined }).find(
          (x) => x.work === old.work,
        )?.percent,
      ).toBe(old.percent);
      expect(() => t("extra", { work: old.work, value: 1 })).toThrow();
    }
    expect(grade(c).find((s) => s.work === c.works[2].id)?.percent).toBe(
      qualWeight === 70 ? 68 : 80,
    );
  },
);
test("late grant blocks close until submitted, cancelled or expired", () => {
  const { c, t, r, start, peers, adv, teacher, write } = make(6, "기본 심사");
  start(5);
  peers();
  adv();
  c.works.forEach((w) => teacher(w));
  const sid = r.roster[5].id;
  t("late", { sid });
  expect(adv).toThrow(/추가 제출/);
  expect(writingOpen(c, sid)).toBe(true);
  c.lateUntil![sid] = Date.now() - 100;
  expect(lateOpen(c, sid)).toBe(false);
  expect(() => write(5)).toThrow();
  adv();
  expect(writingOpen(c, sid)).toBe(false);
});
test("clock applies elapsed, reset, fixed and paused choices", () => {
  const { c, t } = make();
  c.end = Date.now() + 70 * 60000;
  const change = (minutes, clockMode, until = "") =>
    t("settings", { options: { ...c, minutes }, clockMode, until });
  change(23, "elapsed");
  expect(timeLeft(c, "")).toBe(13 * 60);
  const end = c.end;
  change(50, "keep");
  expect(c.end).toBe(end);
  change(40, "restart");
  expect(timeLeft(c, "")).toBe(2400);
  t("clock");
  change(23, "elapsed");
  expect(c.end).toBe(0);
  change(23, "until", new Date(Date.now() + 500000).toISOString());
  expect(timeLeft(c, "")).toBe(500);
});
test("paper issuance cannot win; scan after receipt; keep real submissions", () => {
  const { c, t, r, adv } = make(5, "", { mode: modes[2] });
  t("paper");
  t("approve", { all: true });
  expect(c.works.some((w) => w.submitted || w.approved)).toBe(false);
  expect(adv).toThrow();
  const work = c.works[0].id,
    sid = r.roster[0].id;
  for (const value of ["배부", "작성 중", "회수"])
    t("paperState", { work, value });
  t("scan", { sid, images: ["a".repeat(20)] });
  expect(c.works[0].id).toBe(work);
  t("approve", { all: true });
  expect(c.works.filter((w) => w.approved)).toHaveLength(1);
  expect(() => t("scan", { sid, images: ["b".repeat(20)] })).toThrow();
});
test("batch undo restores only its untouched reviews", () => {
  const { c, t, start, peers } = make(6, "기본 심사", { approveNotes: true });
  start();
  peers((i) => i + 2);
  const refs = c.reviews.slice(0, 16).map((x) => [x.by, x.work]);
  t("publishBatch", { refs });
  expect(c.reviews.filter((x) => x.approved)).toHaveLength(16);
  t("undoBatch", { batch: c.batch?.id });
  expect(c.reviews.some((x) => x.approved)).toBe(false);
});
test("lesson notices, read receipts, help isolation, logout grace", () => {
  const { c, r, t, s, student } = make(4);
  const sid = r.roster[0].id;
  t("roomNotice", { text: "학급" });
  t("notice", { text: "수업" });
  s(sid, "help", { text: "질문" });
  t("direct", { sid, text: "답" });
  s(sid, "ack", { message: "답", notice: "수업" });
  expect(c.signals?.[sid].readAt).toBeTruthy();
  expect(JSON.stringify(student(1))).not.toContain("질문");
  t("create", { options: preset() });
  expect(r.contests[0].bulletin).toBeUndefined();
  expect(r.notice).toBe("학급");
  expect(r.contests[0].signals).toBeUndefined();
  r.roster[0].session = "old";
  t("logoutAll", { grace: true });
  expect(r.roster[0].logoutAt).toBeGreaterThan(Date.now());
  t("logoutAll");
  expect(r.roster[0].session).not.toBe("old");
});
test("localized corrections, revision approval, consent, gallery scope and revocation", () => {
  const { r, c, t, s, start, peers, adv, student } = make(4, "감상 중심", {
    purpose: "감상 나눔",
  });
  start();
  const w = c.works[0],
    work = w.id,
    who = r.roster[0],
    sid = who.id;
  t("annotate", {
    work,
    quote: "첫",
    start: 0,
    note: "살려 봐요",
    kind: "표현",
  });
  expect(
    student(0).works.find((x) => x.id === work)?.corrections,
  ).toBeUndefined();
  peers();
  adv();
  const key = w.corrections![0].key,
    after = "첫눈이 나렸다.";
  const revise = (text) =>
    s(sid, "reflect", { answers: Array(6).fill(""), text });
  revise(after);
  s(sid, "fix", { work, key, after });
  t("verifyFix", { work, key, after });
  expect(w.corrections![0].checked).toBe(true);
  expect(() => s(r.roster[1].id, "fix", { work, key, after })).toThrow();
  const confirm = () => t("proof", { work, proof: proof(c, w, who) });
  expect(confirm).toThrow();
  t("consent", { sid, value: true });
  confirm();
  const args = { work, proof: w.finalStamp };
  t("exhibit", { ...args, label: "이달의 작가", term: "봄" });
  const other = r.roster[1].id;
  s(other, "line", { work, text: "첫눈" });
  s(other, "cheer", { work });
  expect(showcase(r, other)[0]).toMatchObject({ cheers: 1, line: "첫눈" });
  expect(() => t("share", { ...args, enable: true })).toThrow();
  const share = () => t("share", { ...args, enable: true, consent: true });
  share();
  const token = r.exhibits![work].token!;
  expect(Object.keys(showcase(r, "", token)[0]).sort()).toEqual([
    "body",
    "pen",
    "title",
  ]);
  expect(JSON.stringify(view(r, other))).not.toContain(token);
  t("share", { work, enable: false });
  expect(showcase(r, "", token)).toEqual([]);
  share();
  s(sid, "profile", { text: "소개 변경" });
  expect(showcase(r, other)).toEqual([]);
  expect(() => t("proof", args)).toThrow();
  confirm();
  revise("고친 글");
  expect(w.corrections![0].checked).toBeUndefined();
  expect(w.finalStamp).not.toBe(proof(c, w, who));
  t("consent", { sid, value: false });
  expect(w.finalStamp).toBeUndefined();
});
test("24 grade band lessons open with age appropriate tasks", () => {
  for (let b = 0; b < 3; b++)
    for (let i = 0; i < 8; i++) {
      const c = newContest(program(b, i));
      expect(c.minutes).toBe([12, 23, 50][b]);
      expect(c.prompts).toHaveLength(1);
    }
});

import {
  combine,
  divide,
  lessonParts,
  lessonPatch,
  applyParts,
} from "../lib/parts";
test("scoped writes preserve sibling contests even when the database reorders object keys", () => {
  const { r, c } = make(3);
  const other = newContest(preset());
  r.contests.unshift(other);
  const parts = JSON.parse(JSON.stringify(divide(r)));
  parts.room = Object.fromEntries(Object.entries(parts.room).reverse());
  const sub = lessonParts(parts, c.id)!;
  expect(sub[other.id + ":c"]).toBeUndefined();
  const one = structuredClone(combine(sub));
  one.contests[0].bulletin = "수업";
  const patch = lessonPatch(sub, one, c.id);
  expect(Object.keys(patch)).toEqual([c.id + ":c"]);
  const room = combine(applyParts(parts, patch));
  expect(room.contests[0].id).toBe(other.id);
  expect(room.contests[1].bulletin).toBe("수업");
  one.expires = "2027-01-01";
  expect(() => lessonPatch(sub, one, c.id)).toThrow();
});
