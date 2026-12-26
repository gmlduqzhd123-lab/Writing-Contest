import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { preset } from "../lib/catalog.ts";
const base = process.env.TEST_URL || "http://127.0.0.1:3232";
const pre = process.env.TEST_URL ? "third-live" : "third-local";
const chrome = await chromium.launch({ channel: "chrome" }),
  mobile = await webkit.launch();
const t = await chrome.newPage({ viewport: { width: 1024, height: 576 } }),
  s = await mobile.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
let code,
  cid,
  errors = [],
  signed = false;
for (const p of [s, t]) {
  await automateDialogs(p, undefined);
  p.setDefaultTimeout(13000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
}
const btn = (p, n) =>
  p.getByRole("button", { name: n, exact: typeof n === "string" }).first();
const click = (p, n) => btn(p, n).click();
async function req(p, action, data = {}) {
  const r = await p.request.post(base + "/api", {
    data: { action, code, cid, ...data },
  });
  const x = await r.json();
  assert(r.ok(), action + " " + x.error);
  return x;
}
async function snap(p, label) {
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    label + " overflow",
  );
  await p.screenshot({ path: ".local/" + pre + "-" + label + ".png" });
}
async function step(p, n, action) {
  const res = p.waitForResponse(
    (r) =>
      r.url().endsWith("/api") && r.request().postDataJSON()?.action === action,
  );
  await click(p, n);
  const ans = await res;
  assert(ans.ok(), action + " " + (await ans.json()).error);
  await p.waitForTimeout(130);
}
let moved;
try {
  const health = await req(t, "health");
  assert(health.local || base === "https://writing-contest-ys.vercel.app");
  await req(t, "signup", { name: randomUUID(), pass: randomUUID() });
  signed = true;
  const room = (
    await req(t, "addRoom", { name: "세 번째 검증반", grade: "5", count: 30 })
  ).room;
  code = room.code;
  const options = {
    ...preset(),
    approveNotes: true,
    format: "감상 중심",
    purpose: "감상 나눔",
    count: 1,
  };
  cid = (await req(t, "create", { options })).room.contests[0].id;
  await req(t, "next", { stage: 0 });
  await t.goto(base);
  await click(t, /세 번째 검증반/);
  await click(t, "학생 입장 QR");
  assert(
    (await t.getByLabel("학급 링크").inputValue()).endsWith("/?join=" + code),
  );
  await click(t, "닫기");
  await click(t, "대회 만들기");
  await click(t, "8차시 프로그램");
  await click(t, /6차시 · 주장하는 글/);
  await t.getByText(/6차시를 적용/).waitFor();
  await click(t, "← 학급으로");
  await click(t, "대회 관리");
  await click(t, "수업 진행 모드");
  assert.equal(await t.locator(".desks button").count(), 30);
  await snap(t, "teaching");
  assert(
    await t
      .locator(".desks")
      .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
    "30 seats not visible",
  );
  await click(t, "상세 관리");
  await req(t, "settings", {
    options: { ...options, minutes: 23 },
    clockMode: "restart",
  });
  await req(t, "notice", { text: "안내를 읽어요" });
  const [a, b] = room.roster;
  await req(s, "join", { pin: a.pin });
  await s.goto(base);
  await click(s, "안내 읽었어요");
  await s
    .getByRole("button", { name: "안내 읽었어요" })
    .waitFor({ state: "hidden" });
  for (const width of [320, 390]) {
    await s.setViewportSize({ width, height: 844 });
    await snap(s, "next" + width);
  }
  const colors = await btn(s, "우리 반 문학관").evaluate((el) => [
    getComputedStyle(el).color,
    getComputedStyle(el).backgroundColor,
  ]);
  assert.notEqual(colors[0], colors[1]);
  await click(s, "작품 쓰기");
  await s.getByPlaceholder("친구들이 모르는").fill("달빛");
  await s.locator("select").first().selectOption({ index: 1 });
  await s.getByPlaceholder("작품 제목").fill("기차");
  await s.locator(".manuscript").fill("기차가 온다.");
  await s.getByText(/서버 저장 완료/).waitFor();
  await s.context().setOffline(true);
  const latest = "기차가 온다. 하늘은 파랗다.";
  await s.locator(".manuscript").fill(latest);
  await s.waitForTimeout(1700);
  await req(t, "logoutAll");
  await s.context().setOffline(false);
  await s.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await btn(s, /학생 참가하기/).waitFor({ timeout: 38000 });
  const stored = await s.evaluate(async () => {
    const { promise, resolve, reject } = Promise.withResolvers();
    const db = indexedDB.open("keyval-store");
    db.onsuccess = () => {
      const all = db.result
        .transaction("keyval")
        .objectStore("keyval")
        .getAll();
      all.onsuccess = () =>
        resolve(all.result.map((x) => [!!x.cipher, !!x.body]));
      all.onerror = reject;
    };
    db.onerror = reject;
    return promise;
  });
  assert(stored.some((x) => x[0] && !x[1]));
  await req(s, "join", { pin: b.pin });
  await s.reload();
  await click(s, "작품 쓰기");
  assert.equal(await s.locator(".manuscript").inputValue(), "");
  await req(s, "join", { pin: a.pin });
  await s.reload();
  await click(s, "이어서 쓰기");
  await s.waitForFunction(
    (body) => document.querySelector(".manuscript")?.value === body,
    latest,
  );
  await step(s, "작품 제출", "submit");
  console.log("encrypted recovery passed");
  const second = await chrome.newPage();
  await req(second, "join", { pin: b.pin });
  await req(second, "submit", {
    pen: "햇살",
    title: "새벽",
    prompt: options.prompts[0],
    body: "해가 떴다.",
  });
  const ws = (await req(t, "approve", { all: true })).room.contests[0].works;
  const work = ws[0].id;
  await req(t, "next", { stage: 1 });
  await req(t, "annotate", {
    work,
    start: 0,
    quote: "기차가",
    kind: "표현",
    note: "어떤 기차일까요?",
  });
  await req(s, "review", {
    work: ws[1].id,
    note: "첫 장면이 눈앞에 보여요.",
    seconds: 20,
    marks: [],
  });
  await req(second, "review", {
    work,
    note: "기차 소리가 들리는 듯해요.",
    seconds: 20,
    marks: [],
  });
  const refs = [
    [a.id, ws[1].id, false, "첫 장면이 눈앞에 보여요.", "", ""],
    [b.id, work, false, "기차 소리가 들리는 듯해요.", "", ""],
  ];
  const batch = (await req(t, "publishBatch", { refs })).room.contests[0].batch;
  await req(t, "undoBatch", { batch: batch.id });
  await req(t, "publishBatch", { refs });
  await req(t, "next", { stage: 2 });
  await step(s, "대회 새로고침", "read");
  await click(s, "내 결과 · 되돌아보기");
  await s.locator(".editNotes summary").first().click();
  await s.getByText("어떤 기차일까요?").waitFor();
  await snap(s, "corrections");
  const text = "푸른 기차가 온다. 하늘은 파랗다.";
  await s.locator("textarea").last().fill(text);
  await step(s, "되돌아보기 저장", "reflect");
  await req(t, "consent", { sid: a.id, value: true });
  const x = (await req(t, "read")).room.contests[0].works[0];
  const args = { work, proof: x.proof };
  await req(s, "fix", {
    work,
    key: x.corrections[0].key,
    after: "푸른 기차가",
  });
  await req(t, "verifyFix", {
    work,
    key: x.corrections[0].key,
    after: "푸른 기차가",
  });
  await req(t, "proof", args);
  await req(t, "exhibit", { ...args, label: "이달의 작가", term: "겨울" });
  await req(second, "cheer", { work });
  const stamp = (await req(second, "museum")).items[0].stamp;
  await req(second, "bookComment", {
    work,
    stamp,
    text: "파란 풍경이 떠올라요.",
  });
  assert.equal((await req(s, "museum")).items[0].comments.length, 0);
  const comment = (await req(t, "museum")).items[0].comments[0].id;
  await req(t, "moderateComment", { work, stamp, comment, publish: true });
  await req(t, "spotlight", { work, stamp });
  await req(t, "secondNote", {
    work,
    current: text,
    text: "더 또렷해진 첫 문장이 좋아요.",
  });
  assert.equal(
    (await req(s, "read")).room.contests[0].works.find((x) => x.id === work)
      .secondNote.text,
    "더 또렷해진 첫 문장이 좋아요.",
  );
  await second.close();
  await click(s, "← 작가실");
  await click(s, "우리 반 문학관");
  await s.locator(".cover5").first().waitFor();
  await snap(s, "shelf");
  await s.locator(".cover5").first().click();
  await s.locator(".reader5 article").waitFor();
  await s.getByText("파란 풍경이 떠올라요.").waitFor();
  await s.locator(".library5 .type5 summary").click();
  await click(s, "밤 독서");
  await s.locator(".paperTone5-2").waitFor();
  await click(s, "미색 종이");
  await click(s, "목록 보기");
  await s.getByRole("button", { name: /이어서 읽기/ }).waitFor();
  await click(s, "전자책으로 읽기");
  await s.getByText(text, { exact: true }).waitFor();
  await snap(s, "museum");
  if (health.local) {
    const token = (
      await req(t, "share", { ...args, enable: true, consent: true })
    ).room.exhibits[work].token;
    const outside = await mobile.newPage();
    await outside.goto(base + "/#read=" + code + "." + token);
    await outside.getByText(text, { exact: true }).waitFor();
    await req(t, "share", { work, enable: false });
    await outside.reload();
    await outside.getByText(/공유가 종료/).waitFor();
    await outside.close();
  }
  await req(s, "profile", { text: "새 소개" });
  assert.equal((await req(s, "museum")).items.length, 0);
  const { stats } = await req(t, "stats");
  assert(stats.auto && stats.size > 0);
  moved = (await req(t, "transfer", { name: "새 학급", grade: "6" })).room;
  assert(
    !moved.contests.length &&
      moved.roster.length === 30 &&
      moved.roster[0].id !== a.id,
  );
  if (health.local) {
    const { preview } = await req(t, "previewRestore", { slot: "daily" });
    const copy = (await req(t, "autoRestore", { stamp: preview.stamp })).room;
    assert.equal(copy.contests[0].stage, 0);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    pre,
    health.version,
    "QR, teaching, guides, timer, privacy, corrections, museum, storage, transfer",
  );
} finally {
  try {
    if (moved) await req(t, "delete", { code: moved.code });
    if (code) await req(t, "delete");
    if (signed) await req(t, "eraseAccount");
  } finally {
    await chrome.close();
    await mobile.close();
  }
}
