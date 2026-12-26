import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const base = process.env.TEST_URL || "http://127.0.0.1:3232";
const pre = process.env.TEST_URL ? "fifth-live" : "fifth-local";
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
  if (p === s) await automateDialogs(p);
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

const status = await req(t, "health");
assert.equal(status.local, !process.env.TEST_URL);
assert(status.local || base === "https://writing-contest-ys.vercel.app");
try {
  await req(t, "signup", { name: "qa" + randomUUID(), pass: randomUUID() });
  signed = true;
  const room = (
    await req(t, "addRoom", { name: "새봄 글쓰기 교실", grade: "2", count: 4 })
  ).room;
  code = room.code;
  await t.setViewportSize({ width: 1366, height: 850 });
  await t.goto(base);
  await click(t, /새봄 글쓰기 교실/);
  await click(t, "대회 만들기");
  await t.locator(".wizard5").waitFor();
  await snap(t, "start");
  await t.getByLabel("수업 이름").fill("별빛 아래에서");
  await t.locator(".choices5 button").filter({ hasText: "감상 나눔" }).click();
  await click(t, "다음 · 수업 시간");
  await t.locator(".choices5 button").filter({ hasText: "40분" }).click();
  await click(t, "다음 · 글감");
  await t.getByPlaceholder("글감 직접 입력").fill("나의 작은 별");
  await click(t, "추가");
  await click(t, "다음 · 심사");
  await t.getByLabel("한 명이 읽을 작품 수").selectOption("2");
  await click(t, "← 학급으로");
  await click(t, "대회 만들기");
  await t.getByText("서로의 글을 어떻게 읽을까요?").waitFor();
  assert.equal(await t.getByLabel("한 명이 읽을 작품 수").inputValue(), "2");
  await click(t, "다음 · 최종 확인");
  await t.getByText("나의 작은 별", { exact: true }).waitFor();
  await click(t, "이대로 수업 시작");
  await t.locator("dialog.studioDialog").waitFor();
  await t.keyboard.press("Escape");
  await t.locator("dialog.studioDialog").waitFor({ state: "detached" });
  assert.equal((await req(t, "read")).room.contests.length, 0);
  await click(t, "이대로 수업 시작");
  await t.locator("dialog.studioDialog .primary").click();
  await t.locator(".manage5").waitFor();
  const r = (await req(t, "read")).room,
    x = r.contests[0];
  cid = x.id;
  assert.equal(r.contests.length, 1);
  assert.equal(r.today, cid);
  assert.equal(x.stage, 1);
  assert.equal(x.name, "별빛 아래에서");
  assert.equal(x.format, "감상 중심");
  assert.equal(x.count, 2);
  assert.equal(x.prompts.length, 4);
  assert.equal(
    await t.evaluate((code) => sessionStorage.getItem("setup5:" + code), code),
    null,
  );
  await snap(t, "manage");
  await click(t, "← 학급으로");
  await t.locator(".today5").waitFor();
  await snap(t, "dashboard");
  await req(s, "join", { pin: room.roster[0].pin });
  await s.goto(base);
  await s.locator(".task5").waitFor();
  assert.equal(await s.locator(".task5 .writeAction").count(), 1);
  assert.equal(await s.locator(".mobile5 button").count(), 5);
  for (const width of [320, 390, 768]) {
    await s.setViewportSize({ width, height: 844 });
    await snap(s, "student" + width);
  }
  await s.setViewportSize({ width: 390, height: 844 });
  await click(s, "더보기");
  await s.locator(".access5 summary").click();
  for (const label of ["글자 크게", "높은 대비", "움직임 줄이기"])
    await s.getByLabel(label, { exact: true }).check();
  await s.locator("html.large5.contrast5.still5").waitFor();
  await s.locator(".access5 summary").click();
  await click(s, "닫기");
  await snap(s, "accessible");
  await click(s, "글쓰기");
  await click(s, "작품 제출");
  await s.locator(".error5").waitFor();
  assert(
    await s
      .getByPlaceholder("친구들이 모르는")
      .evaluate((el) => el === document.activeElement),
  );
  await s.getByPlaceholder("친구들이 모르는").fill("은하수");
  await s.locator(".writer-options select").first().selectOption({ index: 4 });
  await s.getByPlaceholder("작품 제목").fill("집으로 가는 길");
  const body =
    "어제 밤에 작은 별을 보았다. 강아지와 함께 한참을 올려다봤다. 내가 걷는 길을 비춰 주는 것 같아서 기분이 좋았다.";
  await s.locator(".manuscript").fill(body);
  await s.locator(".type5 summary").click();
  await s.locator(".type5 input").first().fill("23");
  await click(s, "원고지");
  await s.locator(".type5 summary").click();
  await s.locator(".gridPreview5 summary").click();
  await s.locator(".gridPreview5 span").first().waitFor();
  assert.equal((await s.locator(".gridPreview5 span").count()) % 10, 0);
  await click(s, "집중 모드");
  await s.locator(".concentrate").waitFor();
  await s.getByText(/서버 저장 완료/).waitFor();
  await s.locator(".sheet5").evaluate((el) => el.scrollIntoView());
  await snap(s, "writing");
  await s.setViewportSize({ width: 320, height: 532 });
  await snap(s, "compact");
  await s.setViewportSize({ width: 390, height: 844 });
  await click(s, "집중 해제");
  await s.reload();
  await click(s, "이어서 쓰기");
  await s.locator(".sheet5-1").waitFor();
  assert.equal(await s.locator(".manuscript").inputValue(), body);
  assert.equal(
    await s
      .locator(".manuscript")
      .evaluate((el) => getComputedStyle(el).fontSize),
    "23px",
  );
  await step(s, "작품 제출", "submit");
  await s.locator(".receipt5 summary").click();
  assert.equal(await s.locator(".receipt5 article").textContent(), body);
  await snap(s, "receipt");
  await click(s, "내 작품");
  await s.getByText("제출한 글 1편").waitFor();
  await s.locator(".tab5-mine .item summary").first().click();
  assert.equal(
    await s.locator(".tab5-mine .item article").first().textContent(),
    body,
  );
  await click(s, "홈");
  await s.locator(".task5").waitFor();
  await t.reload();
  await click(t, /새봄 글쓰기 교실/);
  await click(t, /제출작 승인/);
  await btn(t, "제출작 모두 승인").waitFor();
  await t.setViewportSize({ width: 768, height: 1024 });
  await snap(t, "works");
  await t
    .locator(".mobile5")
    .getByRole("button", { name: "수업", exact: true })
    .click();
  await t.locator(".checkpoint").waitFor();
  await t.setViewportSize({ width: 320, height: 732 });
  await snap(t, "teacher320");
  await t.setViewportSize({ width: 768, height: 1024 });
  await t
    .locator(".mobile5")
    .getByRole("button", { name: "작품", exact: true })
    .click();
  await btn(t, "제출작 모두 승인").waitFor();
  await req(t, "approve", { all: true });
  await req(s, "logout");
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    pre,
    status.version,
    "draft, dialog, wizard, teacher panes, tiny phone, tablet, accessibility, writing settings, receipt",
  );
} catch (e) {
  for (const p of [s, t])
    console.log((await p.locator("body").innerText()).slice(-310));
  console.log(errors);
  throw e;
} finally {
  try {
    if (code) await req(t, "delete");
    if (signed) await req(t, "eraseAccount");
  } finally {
    await chrome.close();
    await mobile.close();
  }
}
