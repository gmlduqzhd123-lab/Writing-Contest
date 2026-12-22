import { expect, test } from "vitest";
import { newContest, roster, mutate, view, opening } from "../lib/engine";
import { methods, judging, grade, allocate, type Room } from "../lib/model";
import { preset, prompts, titles } from "../lib/catalog";
function make(n = 22, custom = {}) {
  const c = newContest({ ...preset(), method: methods[1], ...custom });
  const r: Room = {
    name: "test",
    code: "ABCDEF",
    grade: "5",
    unit: "별",
    owner: "private-key",
    roster: roster(Array(n).fill("")),
    contests: [c],
    archived: false,
    expires: "",
    templates: [],
    favorites: [],
  };
  const run = (id: string, action: string, b: any = {}) =>
    mutate(r, id, { cid: c.id, action, ...b });
  const teacher = (a: string, b: any = {}) => run("teacher", a, b);
  const next = () => teacher("next", { stage: c.stage });
  next();
  function write(i: number, pen = "별" + i) {
    run(r.roster[i].id, "submit", {
      pen,
      title: "제목" + i,
      body: "긴 글입니다.",
      prompt: c.prompts[0],
    });
  }
  function open() {
    r.roster.forEach((_, i) => write(i));
    teacher("approve", { all: true });
    next();
  }
  return { r, c, run, teacher, next, write, open };
}
test("12 presets and unique 500 prompts", () => {
  expect(new Set(prompts.map((x) => x.text)).size).toBe(500);
  expect(titles.length).toBe(12);
  titles.forEach((x, i) => expect(newContest(preset(i)).name).toBe(x));
});
test("original 22×22, 1250 points, self excluded", () => {
  const { c, run, teacher, open, next } = make();
  open();
  for (const [id, ids] of Object.entries(c.tasks))
    for (const work of ids)
      run(id, "review", {
        work,
        marks: Array(5).fill(10),
        note: "칭찬합니다.",
      });
  expect(c.reviews.length).toBe(484);
  next();
  expect(() => next()).toThrow();
  c.works.forEach((w) =>
    teacher("review", { work: w.id, marks: [200], note: "좋은 글" }),
  );
  next();
  expect(
    c.ranks.every(
      (v) => v.possible === 1250 && v.total === 1250 && v.rank === 1,
    ),
  ).toBe(true);
});
test("weighted 85 × .7 + 95 × .3, no double counting", () => {
  const { c, run, teacher, open } = make(3, { method: methods[0] });
  open();
  const work = c.works[0].id;
  for (const id of Object.keys(c.tasks))
    for (let i = 0; i < 2; i++)
      run(id, "review", {
        work,
        marks: [8, 9, 8, 9, i ? 8 : 9],
        note: "내 생각",
      });
  teacher("review", { work, marks: [10, 9, 10, 9, 10], note: "선생님" });
  expect(grade(c).find((x) => x.work === work)?.percent).toBe(87.6);
  expect(c.reviews).toHaveLength(4);
});
test("weighted 100 point rubric", () => {
  const { c, run, teacher, open } = make(2, { ...preset(5) });
  open();
  const work = c.works[0].id;
  run(c.works[1].author, "review", {
    work,
    marks: [20, 15, 15, 25, 10],
    note: "참신해요",
  });
  teacher("review", { work, marks: [20, 20, 20, 25, 10], note: "좋아요" });
  expect(grade(c).find((x) => x.work === work)?.percent).toBe(88);
});
test("assignment fairness 30 × 5 with and without self", () => {
  const { c, r, open } = make(30, {
    judging: judging[2],
    method: methods[0],
    self: false,
  });
  open();
  for (const w of c.works)
    expect(Object.values(c.tasks).filter((a) => a.includes(w.id))).toHaveLength(
      5,
    );
  expect(Object.values(c.tasks).flat()).toHaveLength(150);
});
test("no personal data, scores, drafts, other unassigned works", () => {
  const { r, c, write, open, teacher, run } = make(8, {
    judging: judging[2],
    method: methods[0],
    count: 2,
    self: false,
  });
  open();
  const s = r.roster[0],
    v = view(r, s.id),
    raw = JSON.stringify(v);
  expect(v.contests[0].works.length).toBe(3);
  expect(raw).not.toContain(r.owner);
  expect(raw).not.toContain(s.pin);
  expect(raw).not.toContain(r.roster[2].id);
  expect(() => run(s.id, "next", { stage: 2 })).toThrow();
  expect(() =>
    run(s.id, "review", {
      work: c.works[0].id,
      marks: [1, 1, 1, 1, 1],
      note: "강제",
    }),
  ).toThrow();
  expect(() => run(s.id, "submit", {})).toThrow();
});
test("capacity, duplicate pen, late change and absences", () => {
  const { r, c, write, teacher } = make(3, { limit: 1 });
  write(0);
  expect(() => write(1)).toThrow(/마감/);
  expect(() => write(1, "별0")).toThrow(/필명/);
  teacher("roster", { op: "absent", sid: r.roster[1].id });
  expect(() => view(r, r.roster[1].id)).toThrow();
});
test("committee and teacher only", () => {
  const { c, r, open } = make(5, { ...preset(7), judging: judging[4] });
  open();
  expect(Object.keys(c.tasks)).toHaveLength(0);
  c.judging = judging[3];
  c.judges = r.roster.slice(0, 2).map((s) => s.id);
  opening(c, r);
  expect(Object.keys(c.tasks)).toHaveLength(2);
});
test("one private recommendation per reader, no self vote", () => {
  const { r, c, run, open } = make(3);
  open();
  const id = r.roster[0].id,
    vote = (i: number) => run(id, "vote", { work: c.works[i].id });
  expect(() => vote(0)).toThrow();
  vote(1);
  vote(2);
  expect(Object.values(c.votes!)).toEqual([c.works[2].id]);
  expect(view(r, id).contests[0].pick).toBe(c.works[2].id);
  expect(view(r, r.roster[1].id).contests[0].pick).toBe("");
});
test("combined prompts honor capacity and remain visible to readers", () => {
  const { c, r, run, teacher, next } = make(2, {
    limit: 1,
    blend: true,
    prompts: ["시간", "산책", "비밀"],
  });
  const work = {
    pen: "첫째",
    title: "새벽",
    body: "글입니다.",
    prompt: "시간",
    extraPrompt: "산책",
  };
  run(r.roster[0].id, "submit", work);
  expect(() =>
    run(r.roster[1].id, "submit", { ...work, pen: "둘째", prompt: "비밀" }),
  ).toThrow(/마감/);
  run(r.roster[1].id, "submit", {
    ...work,
    pen: "둘째",
    prompt: "비밀",
    extraPrompt: "",
  });
  teacher("approve", { all: true });
  next();
  expect(
    view(r, r.roster[1].id).contests[0].works.find(
      (w) => w.id === c.works[0].id,
    )?.extraPrompt,
  ).toBe("산책");
});
test("excuse outstanding review, preserve at least one peer", () => {
  const { c, r, teacher, open } = make(3);
  open();
  teacher("excuse", { sid: r.roster[1].id, work: c.works[0].id });
  expect(c.tasks[r.roster[1].id]).not.toContain(c.works[0].id);
  expect(() =>
    teacher("excuse", { sid: r.roster[2].id, work: c.works[0].id }),
  ).toThrow(/한 명/);
});
