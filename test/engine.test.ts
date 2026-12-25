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

test("strict timing, pause, insufficient length and a personal extension", () => {
  const { r, c, run, teacher } = make(2, {
    policy: "엄격형",
    words: 3,
    sentences: 1,
  });
  const id = r.roster[0].id,
    write = (body) =>
      run(id, "submit", {
        title: "첫 작품",
        prompt: c.prompts[0],
        pen: "솔",
        body,
      });
  expect(() => write("봄")).toThrow(/부족/);
  teacher("clock");
  expect(() => write("봄이 왔어요.")).toThrow(/정지/);
  c.end = Date.now() - 10000;
  expect(() => write("봄이 왔어요.")).toThrow(/종료/);
  teacher("extend", { sid: id });
  write("봄이 왔어요.");
  expect(c.works[0].submitted).toBe(true);
});
test("late submissions, stage rollback and snapshots preserve marks", () => {
  const { r, c, run, teacher, next, write } = make(4);
  write(0);
  write(1);
  write(2);
  teacher("approve", { all: true });
  next();
  const sid = r.roster[3].id;
  run(r.roster[1].id, "review", {
    work: c.works[0].id,
    marks: [9, 8, 9, 8, 7],
    note: "좋아요",
  });
  teacher("late", { sid });
  write(3);
  teacher("approve", { all: true });
  expect(c.tasks[r.roster[0].id]).toContain(c.works[3].id);
  teacher("back", { stage: 2 });
  next();
  expect(c.reviews.length).toBe(1);
  teacher("undo");
  expect(c.stage).toBe(1);
  teacher("undo");
  expect(c.reviews.length).toBe(1);
  teacher("roster", { sid, op: "absent" });
  expect(c.tasks[sid]).toHaveLength(0);
});
test("moderation stays locked and scratch is private", () => {
  const { r, c, run, teacher, next, open } = make(3, { approveNotes: true });
  open();
  const by = r.roster[0].id,
    work = c.works[1].id;
  const send = () =>
    run(by, "review", {
      work,
      marks: [10, 8, 9, 10, 9],
      note: "인물의 대화가 좋아요.",
    });
  run(by, "scratch", { work, value: { note: "임시 메모" } });
  expect(JSON.stringify(view(r, r.roster[2].id))).not.toContain("임시 메모");
  send();
  teacher("moderate", { work, by, hide: true });
  expect(() => send()).toThrow();
  expect(c.reviews[0].hidden).toBe(true);
  teacher("moderate", { work, by, unlock: true });
  send();
  expect(c.reviews[0].history).toHaveLength(1);
  expect(next).toThrow(/심사/);
  for (const [who, ids] of Object.entries(c.tasks))
    for (const key of ids)
      if (who !== by || key !== work)
        run(who, "review", {
          work: key,
          marks: [8, 8, 8, 8, 8],
          note: "구성이 좋았어요.",
        });
  next();
  expect(() => send()).toThrow();
});
test("finalists are reassigned without deleting qualifying reviews", () => {
  const { r, c, run, teacher, next, open } = make(6, {
    format: "예선·결선",
    method: methods[0],
    judging: judging[2],
    count: 3,
    self: false,
  });
  open();
  const mark = () =>
    Object.entries(c.tasks).forEach(([sid, ids]) =>
      ids.forEach((work) =>
        run(sid, "review", {
          work,
          marks: [c.works.findIndex((w) => w.id === work), 8, 9, 8, 7],
          note: "읽었어요.",
        }),
      ),
    );
  mark();
  teacher("finalRound");
  expect(c.finalists).toHaveLength(2);
  expect(c.preliminary).toHaveLength(18);
  mark();
  next();
  c.works.forEach((w) =>
    teacher("review", {
      work: w.id,
      marks: [7, 8, 9, 8, 7],
      note: "잘했어요.",
    }),
  );
  next();
  expect(c.ranks).toHaveLength(6);
  expect(c.ranks.slice(0, 2).every((x) => c.finalists?.includes(x.work))).toBe(
    true,
  );
});
import { divide, applyParts, combine, diffParts } from "../lib/parts";
test("one review changes one storage row and reconstructs the class", () => {
  const { c, r, run, open } = make(30);
  open();
  const prev = structuredClone(divide(r));
  run(r.roster[0].id, "review", {
    work: c.works[1].id,
    marks: [1, 1, 1, 1, 1],
    note: "메모",
  });
  const patch = diffParts(prev, divide(r));
  expect(Object.keys(patch).filter((k) => k.includes(":r:"))).toHaveLength(1);
  expect(Object.keys(patch).length).toBeLessThanOrEqual(2);
  expect(combine(applyParts(prev, patch))).toEqual(r);
});

test("consent, reports, class messages and joint revisions respect publication", () => {
  const { r, c, teacher, open, run, next } = make(2, {
    approveNotes: true,
    self: false,
    minNotes: 0,
    method: methods[0],
  });
  open();
  const sid = r.roster[0].id,
    other = r.roster[1].id,
    work = c.works[0].id;
  teacher("consent", { sid, value: true });
  teacher("direct", { sid, text: "개별 안내" });
  teacher("observe", { sid, text: "관찰 전용" });
  teacher("feature", { work, lesson: "문장 다듬기" });
  run(sid, "propose", { text: "함께 바꾼 문장" });
  expect(JSON.stringify(view(r, other))).not.toContain("함께 바꾼 문장");
  teacher("chooseEdit", { sid });
  expect(view(r, other).contests[0].selectedEdit).toBe("함께 바꾼 문장");
  expect(JSON.stringify(view(r, other))).not.toContain("개별 안내");
  expect(JSON.stringify(view(r, sid))).not.toContain("관찰 전용");
  expect(view(r, sid).roster[0].consent).toBe(true);
  for (const w of c.works) {
    const item = { work: w.id, note: "첫 장면", marks: [9, 9, 9, 9, 8] };
    run(w.author === sid ? other : sid, "review", item);
    teacher("review", item);
  }
  next();
  next();
  teacher("extraAward", { sid, value: "성장상" });
  expect(next).toThrow(/승인/);
  for (const v of c.reviews.filter((v) => v.by !== "teacher"))
    teacher("moderate", { by: v.by, work: v.work, hide: true });
  next();
  const read = () =>
    view(r, sid).contests[0].reviews.find((v) => v.by === "peer") as any;
  expect(read()).toBeUndefined();
  teacher("moderate", { work, by: other, publish: true });
  expect(read().note).toBe("첫 장면");
  run(sid, "report", { ref: read().ref, reason: "확인 부탁" });
  expect(read()).toBeUndefined();
  expect(() => teacher("storeContest")).toThrow(/신고/);
  teacher("moderate", { by: other, work, resolve: true });
  teacher("storeContest");
  expect(view(r, sid).contests[0].summaryOnly).toBe(true);
  expect(view(r, sid).contests[0].works[0].body).toBe("");
  teacher("storeContest");
  expect(view(r, sid).contests[0].awardsExtra?.[sid]).toBe("성장상");
});
test("short modes, long modes and feedback-only reviews", () => {
  for (const n of [3, 5, 10]) {
    const { c, open } = make(22, {
      judging: judging[2],
      count: n,
      self: false,
      method: methods[0],
    });
    open();
    expect(Object.values(c.tasks).flat().length).toBe(22 * n);
  }
  const { r, c, run, teacher, open, next } = make(2, {
    format: "감상 중심",
    self: false,
    method: methods[0],
  });
  open();
  run(r.roster[0].id, "review", {
    work: c.works[1].id,
    marks: [],
    note: "오늘의 이야기",
  });
  expect(c.reviews[0].marks).toHaveLength(0);
  run(r.roster[1].id, "review", {
    work: c.works[0].id,
    note: "정말 신기했어요.",
  });
  next();
  for (const w of c.works)
    teacher("review", {
      work: w.id,
      marks: [9, 9, 9, 9, 9],
      note: "활동 완료",
    });
  next();
  expect(c.ranks[0].percent).toBe(90);
});
