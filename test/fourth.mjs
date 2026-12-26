import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { preset } from "../lib/catalog.ts";
const base = process.env.TEST_URL || "http://127.0.0.1:3232";
const pre = process.env.TEST_URL ? "fourth-live" : "fourth-local";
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

import QRCode from "qrcode";
async function fresh(p) {
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
}
try {
  const status = await req(t, "health");
  assert.equal(status.local, !process.env.TEST_URL);
  assert(status.local || base === "https://writing-contest-ys.vercel.app");
  await req(t, "signup", { name: "qa" + randomUUID(), pass: randomUUID() });
  signed = true;
  const room = (
    await req(t, "addRoom", { name: "네 번째 수업 검증", grade: "5", count: 4 })
  ).room;
  code = room.code;
  await t.goto(base);
  await click(t, /네 번째 수업 검증/);
  await click(t, "대회 만들기");
  await click(t, "8차시 프로그램");
  await t.getByText("8차시 일괄 개설 · 일정과 목표").first().click();
  await t
    .getByLabel("1차시 목표", { exact: true })
    .fill("나의 특징 두 가지 쓰기");
  await t.getByLabel("8차시 일정", { exact: true }).fill("2035-03-10T09:00");
  await snap(t, "series");
  await step(t, "8차시 모두 만들기", "series");
  let all = (await req(t, "read")).room.contests;
  assert.equal(all.length, 8);
  assert.equal(all[0].rule, "나의 특징 두 가지 쓰기");
  assert(all[7].start);
  const [one, two] = all;
  cid = one.id;
  await req(t, "next", { stage: 0 });
  await req(t, "today");
  const sid = room.roster[0].id;
  await req(s, "join", { pin: room.roster[0].pin });
  await s.goto(base);
  await s
    .getByText(/선생님이 지정한 오늘의 수업/)
    .first()
    .waitFor();
  await snap(s, "today");
  await click(s, "작품 쓰기");
  await s.getByPlaceholder("친구들이 모르는").fill("노을");
  const select = s.locator("select").first();
  if ((await select.count()) && (await select.locator("option").count()) > 1)
    await select.selectOption({ index: 1 });
  await s.getByPlaceholder("작품 제목").fill("가을");
  const body = "따뜻한 노을빛을 보았다. 마음이 편안했다.";
  await s.locator(".manuscript").fill(body);
  await s.getByText(/서버 저장 완료/).waitFor();
  await req(t, "suspend", { explanation: "손을 멈추고 칠판을 보세요." });
  await fresh(s);
  await s.locator(".lessonLock").waitFor();
  assert(
    await s.locator(".manuscript").evaluate((x) => !!x.closest("[inert]")),
  );
  await snap(s, "pause");
  await req(t, "suspend");
  await fresh(s);
  await s.locator(".lessonLock").waitFor({ state: "hidden" });
  await step(s, "작품 제출", "submit");
  await t.reload();
  await click(t, /네 번째 수업 검증/);
  await click(t, "대회 관리");
  await click(t, "수업 진행 모드");
  await t.locator(".desks button").first().click();
  assert.equal(await t.locator(".desks [aria-pressed=true]").count(), 1);
  await click(t, "제출작 확인");
  await t.locator(".teaching summary").first().click();
  await snap(t, "inbox");
  await step(t, "반환", "approve");
  assert(await t.locator(".teaching").isVisible());
  const { preview } = await req(t, "previewRestore", { slot: "receipt" });
  assert.equal(preview.rows.length, 1);
  assert.equal(preview.rows[0].body, body);
  const work = preview.rows[0].work;
  await req(t, "notice", { text: "다음 활동" });
  const stale = await t.request.post(base + "/api", {
    data: {
      action: "recover",
      code,
      target: cid,
      stamp: preview.stamp,
      slot: "receipt",
      work,
      sid,
    },
  });
  assert(!stale.ok());
  const current = (await req(t, "previewRestore", { slot: "receipt" })).preview;
  await req(t, "recover", {
    target: cid,
    stamp: current.stamp,
    slot: "receipt",
    work,
    sid,
  });
  const before = (await req(t, "previewRestore", { slot: "rescue" })).preview;
  assert.equal(before.rows[0].body, body);
  await click(t, "상세 관리");
  await t.locator(".live.masked").waitFor();
  await click(t, "교사용 화면");
  await step(t, "새로고침", "read");
  await t
    .locator(".manage5 button")
    .filter({ hasText: /^작품/ })
    .first()
    .click();
  await t.locator("summary").filter({ hasText: "종이 수업" }).first().click();
  const img = await QRCode.toBuffer(
    base + "/?join=" + code + "&paper=" + work,
    { width: 500 },
  );
  await t.getByLabel(/활동지 QR 촬영/).setInputFiles({
    name: "practice.png",
    mimeType: "image/png",
    buffer: img,
  });
  await t.waitForFunction(
    (sid) =>
      document.querySelector('select[aria-label="대신 등록할 학생"]')?.value ===
      sid,
    sid,
  );
  await snap(t, "qr");
  await req(t, "approve", { work });
  await req(t, "next", { cid: two.id, stage: 0 });
  await req(t, "today", { cid: two.id });
  await s.reload();
  await s
    .getByText(/선생님이 지정한 오늘의 수업/)
    .first()
    .waitFor();
  await click(s, "작품 쓰기");
  await s.getByText("이전 차시의 내 작품 1편").click();
  await s.evaluate(() => {
    window.badEvents = [];
    for (const x of ["invalid", "submit"])
      document
        .querySelector("form.writer")
        .addEventListener(x, () => window.badEvents.push(x), true);
  });
  await click(s, "이 글로 시작하기");
  assert.deepEqual(await s.evaluate(() => window.badEvents), []);
  assert.equal(await s.locator(".manuscript").inputValue(), body);
  await snap(s, "previous");
  await req(t, "savePoint");
  const stats = (await req(t, "stats")).stats;
  assert(
    stats.receipts === 1 &&
      stats.period &&
      stats.rescue &&
      Object.keys(stats.history).length,
  );
  await req(s, "logout");
  assert((await req(t, "read")).room.roster[0].leftAt);
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    pre,
    status.version,
    "8 lessons, mobile pause, return, receipt recovery, QR scan, next lesson, stats",
  );
} finally {
  try {
    if (code) await req(t, "delete");
    if (signed) await req(t, "eraseAccount");
  } finally {
    await chrome.close();
    await mobile.close();
  }
}
