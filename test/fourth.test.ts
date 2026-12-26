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
test("gallery keeps approved text until explicit replacement, supports rollback and revocation", () => {
  const { r, c, t, s } = finished(),
    w = c.works[0],
    sid = w.author,
    work = w.id;
  t("consent", { sid, value: true });
  const stamp = proof(c, w, r.roster[0]);
  t("proof", { work, proof: stamp });
  t("exhibit", { work, proof: stamp, label: "우리 반 작품" });
  t("share", { work, consent: true, enable: true, proof: stamp });
  const token = r.exhibits![work].token;
  s(sid, "reflect", {
    text: "봄날의 운동장",
    answers: ["봄", "", "", "", "", ""],
  });
  expect(showcase(r, sid)[0].body).toBe(w.body);
  expect(showcase(r, "", token)[0].body).toBe(w.body);
  t("proof", { work, proof: proof(c, w, r.roster[0]), replace: true });
  expect(showcase(r, sid)[0].body).toBe(w.revision);
  expect(showcase(r, "", token)).toHaveLength(0);
  t("restoreEdition", { work, stamp });
  expect(showcase(r, sid)[0].body).toBe(w.body);
  t("consent", { sid, value: false });
  expect(showcase(r, sid)).toHaveLength(0);
});
test("mixed raw weights flagged and normalized before ranking", () => {
  const { c, start, adv, peers, t } = make(4, "", { method: "원본 합산" });
  start();
  const by = Object.keys(c.tasks).find((x) => x !== c.works[0].author)!;
  c.tasks[by] = c.tasks[by].filter((x) => x !== c.works[0].id);
  peers();
  adv();
  c.works.forEach((w) =>
    t("review", { marks: [200], note: "교사 의견", work: w.id }),
  );
  expect(fairness(c).mixed).toBe(true);
  expect(() => adv()).toThrow();
  t("weights", { value: 70 });
  expect(new Set(grade(c).map((x) => x.percent))).toEqual(new Set([86]));
});
test("required answers, revision, individual exceptions and unresolved help gate storage", () => {
  const { r, c, t, s } = finished({
      reflectionRequired: true,
      requiredAnswers: [1],
    }),
    w = c.works[0],
    work = w.id,
    answers = ["", "두 번째 답", "", "", "", ""];
  expect(() => s(w.author, "reflect", { text: w.body, answers })).toThrow(
    /원문/,
  );
  expect(() =>
    s(w.author, "reflect", {
      text: "수정",
      answers: ["답", "", "", "", "", ""],
    }),
  ).toThrow(/2번/);
  s(w.author, "reflect", { text: "다시 쓴 원고", answers });
  expect(completed(c, w)).toBe(true);
  t("followUp", { work, reason: "장면 추가" });
  expect(closing(r, c).need.length).toBe(3);
  c.works.forEach((x) =>
    t("followUp", { work: x.id, waive: true, reason: "종이 제출" }),
  );
  s(w.author, "help", { text: "확인" });
  expect(() => t("storeContest")).toThrow();
  t("resolve", { sid: w.author });
  t("storeContest");
  expect(c.stored).toBe(true);
});
test("closing warning, suspension and today status", () => {
  const { c, r, t, write, student } = make(3);
  t("today");
  expect(view(r, r.roster[0].id).today).toBe(c.id);
  c.end = Date.now() + 40000;
  t("settings", { options: { ...c }, clockMode: "restart" });
  expect(timeLeft(c, "")).toBe(c.minutes * 60);
  t("late", { sid: r.roster[1].id, minutes: 5 });
  const until = c.lateUntil![r.roster[1].id];
  t("closeWriting");
  t("suspend", { explanation: "설명" });
  c.suspendedAt! -= 10000;
  expect(student(0).explanation).toBe("설명");
  expect(() => write(0)).toThrow();
  t("suspend");
  expect(c.lateUntil![r.roster[1].id]).toBeGreaterThanOrEqual(until + 10000);
  c.closeAt = Date.now() - 1;
  expect(() => write(0)).toThrow();
  t("closeWriting", { reopen: true });
  write(0);
});

import { ordered, recommend, measure, growthRecord } from "../lib/round4";
import { timedLesson } from "../lib/lessons";
import { receipt, restoreOne, restoreAll, point } from "../lib/recovery";
import { divide, combine } from "../lib/parts";
test("quota reflects planned and measured pace and class size", () => {
  const { r, c } = make(30);
  for (const [i, v] of [
    [20, 2],
    [40, 5],
    [80, 8],
  ])
    expect(recommend({ ...c, ...timedLesson("5", i, 0) }, r).count).toBe(v);
  expect(recommend({ ...c, planMinutes: 40 }, r, 200).count).toBe(3);
  expect(recommend(c, { ...r, roster: r.roster.slice(0, 2) }, 60).count).toBe(
    1,
  );
});
test("review evidence, rewrite, guidance and assessor privacy", () => {
  const { r, c, s, t, start } = make(3, "기본 심사", {
    requireQuote: true,
    requireImprove: true,
  });
  start();
  const by = r.roster[0].id,
    work = c.tasks[by][0],
    data = { work, marks: [9, 8, 7, 8, 6], note: "느낌이 생생해요" };
  expect(() => s(by, "review", data)).toThrow(/근거/);
  const full = { ...data, quote: "두 번째", improve: "장소를 써 주세요" };
  s(by, "review", full);
  t("moderate", { by, work, rewrite: "예시 추가" });
  expect(() => s(by, "review", { ...full, note: data.note + "!" })).toThrow();
  s(by, "review", { ...full, note: "운동장의 함성이 들리는 듯해요" });
  t("quality", { by, work, value: "구체적으로 썼어요" });
  expect(view(r, by).contests[0].reviews[0].quality).toBe("구체적으로 썼어요");
  expect(JSON.stringify(view(r, r.roster[1].id))).not.toContain(
    "구체적으로 썼어요",
  );
});
test("paper handoff, digital draft, scan and submission stay separate", () => {
  const { r, c, t, s } = make(3, "", { mode: modes[3] });
  const sid = r.roster[0].id;
  t("paper");
  const w = c.works[0],
    work = w.id;
  t("paperState", { work, value: "배부" });
  const data = {
    pen: "별",
    title: "시",
    body: "따뜻한 햇빛",
    prompt: c.prompts[0],
  };
  s(sid, "draft", data);
  expect(w.handoff).toBe("배부");
  t("scan", { sid, images: ["a".repeat(20)] });
  expect(w.submitted).toBe(false);
  s(sid, "submit", { ...data, body: "손끝에 따뜻한 햇빛", version: w.version });
  expect(w.paperPhotos).toHaveLength(1);
  expect(w.body).toContain("손끝");
  expect(w.handoff).toBe("회수");
});
test("program batch, reservation and today's class order", () => {
  const { r, c, t, s } = make(5),
    opts = {
      band: 1,
      dates: Array(8).fill("2030-01-01"),
      goals: Array(8).fill("구체적인 예시"),
    };
  t("series", opts);
  expect(r.contests.length).toBe(9);
  expect(r.contests[6].lessonNo).toBe(7);
  expect(ordered(r)[0].id).toBe(c.id);
  expect(() => s(r.roster[1].id, "series", opts)).toThrow();
  expect(() => t("series", { ...opts, dates: [""] })).toThrow();
});
test("stored writing summary retains growth without private text, consent or student editor escalation", () => {
  const { r, c, t, s } = finished(),
    w = c.works[0],
    sid = w.author,
    work = w.id;
  s(sid, "goalText", { text: "두 문장" });
  s(sid, "goalCheck", { value: true, work });
  t("consent", { sid, value: true });
  const stamp = proof(c, w, r.roster[0]);
  t("proof", { work, proof: stamp });
  t("exhibit", { work, proof: stamp, label: "우리 반 작품" });
  const editor = r.roster[1].id;
  expect(() => s(editor, "nominate", { work })).toThrow();
  t("editor", { sid: editor, value: true });
  s(editor, "nominate", { work });
  expect(r.exhibits![work].nominations).toEqual([editor]);
  t("storeContest");
  const safe = view(r, sid, "", true).contests[0].works[0];
  expect(safe.body).toBe("");
  expect(safe.growth).toEqual(measure(c, w));
  expect(growthRecord([{ t: c, w: safe }]).join()).toContain("100%");
  expect(view(r, "teacher", "", true).contests[0].works[0].body).toBe(w.body);
  expect((view(r, editor) as any).publicationLog).toBeUndefined();
});
test("receipt and pre-restore state stay private; scored work is not overwritten", () => {
  const { r, c, t, write } = make(3);
  write(0);
  const w = c.works[0];
  const sid = w.author,
    work = w.id,
    cid = c.id;
  receipt(r, { action: "submit", cid }, sid);
  const before = point(structuredClone(r));
  const copy = combine(divide(r));
  expect(copy.contests[0].receipts[work].body).toBe(w.body);
  expect(view(r, "teacher").contests[0].receipts).toBeUndefined();
  t("approve", { work });
  w.body = "기존 채점본";
  restoreOne(r, r, { target: cid, sid, work, slot: "receipt" });
  expect(w.body).toBe("기존 채점본");
  expect(w.recovered?.body).toContain("첫 번째");
  t("consent", { sid, value: false });
  expect(restoreAll(r, before).roster[0].consent).toBe(false);
});

test("즉시 시작은 새 수업만 열고 학생에게 오늘의 수업으로 전달한다", () => {
  const { r, t, c } = make(5);
  const before = JSON.stringify(c);
  t("create", { options: { ...preset(), name: "즉시 시작" }, startNow: true });
  const x = r.contests[0];
  expect(x.stage).toBe(1);
  expect(x.end).toBeGreaterThan(Date.now());
  expect(r.today).toBe(x.id);
  expect(view(r, r.roster[0].id).today).toBe(x.id);
  expect(JSON.stringify(c)).toBe(before);
});
test("예약 수업과 보관 학급은 즉시 시작 거부", () => {
  const { r, t } = make(3);
  expect(() =>
    t("create", {
      options: {
        ...preset(),
        start: new Date(Date.now() + 360000).toISOString(),
      },
      startNow: true,
    }),
  ).toThrow();
  r.archived = true;
  expect(() => t("create", { options: preset(), startNow: true })).toThrow();
  expect(r.contests.length).toBe(1);
});
