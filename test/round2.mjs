import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import sharp from "sharp";
const base = process.env.TEST_URL || "http://127.0.0.1:3232";
const pre = process.env.TEST_URL ? "release" : "lab";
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
try {
  const health = await req(t, "health");
  assert(health.ok && health.local === !process.env.TEST_URL);
  await req(t, "signup", { name: "qa" + randomUUID(), pass: randomUUID() });
  signed = true;
  const { room } = await req(t, "addRoom", {
    name: "별빛 연습반",
    count: 4,
    grade: "5",
  });
  code = room.code;
  await t.goto(base);
  await click(t, /별빛 연습반/);
  await click(t, "대회 만들기");
  await click(t, "상세 설정");
  await click(t, "40분");
  await t.getByLabel("운영 방식").selectOption({ label: "감상 나눔" });
  await t.getByPlaceholder("예) 2027학년도 1학기").fill("연습 1학기");
  await snap(t, "time");
  await step(t, "대회 개최", "create");
  const c = (await req(t, "read")).room.contests[0];
  cid = c.id;
  assert.equal(c.minutes, 23);
  assert.equal(c.purpose, "감상 나눔");
  assert.equal(c.term, "연습 1학기");
  await step(t, "글쓰기 시작", "next");
  await req(s, "join", { pin: room.roster[0].pin });
  await s.goto(base);
  await click(s, "작품 쓰기");
  await s.getByPlaceholder("친구들이 모르는").fill("봄빛");
  await s.locator("select").first().selectOption({ index: 1 });
  await s.getByPlaceholder("작품 제목").fill("새가 왔다");
  await s.locator(".manuscript").fill("첫 문장.");
  await s.getByText(/서버 저장 완료/).waitFor();
  await s.locator(".coach summary").first().click();
  await click(s, "첫 문장");
  await s
    .locator(".coach")
    .first()
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await s.waitForTimeout(300);
  await snap(s, "coach");
  const body = "작은 새가 왔다. 창문을 열어 주었다. 마지막 문장도 저장합니다.";
  await s.locator(".manuscript").fill(body);
  await click(s, "메뉴");
  await click(s, "로그아웃");
  await btn(s, /학생 참가하기/).waitFor();
  assert.equal((await req(t, "read")).room.contests[0].works[0].body, body);
  console.log("last keystroke before logout saved");
  await req(s, "join", { pin: room.roster[0].pin });
  await s.reload();
  await click(s, "이어서 쓰기");
  assert.equal(await s.locator(".manuscript").inputValue(), body);
  await step(s, "작품 제출", "submit");
  const works = () =>
    t.locator(".manage5 button").filter({ hasText: /^작품/ }).first().click();
  await works();
  await t.locator("summary").filter({ hasText: "종이 수업" }).first().click();
  await t.getByLabel("대신 등록할 학생").selectOption(room.roster[1].id);
  const file = async (color) => ({
    name: "work.jpg",
    mimeType: "image/jpeg",
    buffer: await sharp({
      create: { width: 240, height: 180, channels: 3, background: color },
    })
      .jpeg()
      .toBuffer(),
  });
  await t
    .locator("input[type=file]")
    .first()
    .setInputFiles([await file("#bce6dd"), await file("#f3b254")]);
  await t.locator(".photo").first().waitFor();
  await t.getByRole("button", { name: "뒤로" }).first().click();
  await click(t, "이 사진 삭제");
  await click(t, "자르기 · 밝기 · 이름 가리기");
  await t.locator("canvas").waitFor();
  await t.waitForTimeout(250);
  await t.locator("input[type=range]").first().fill("10");
  await click(t, "편집 적용");
  await t.locator("canvas").waitFor({ state: "hidden" });
  await step(t, "촬영본 등록", "scan");
  await click(t, "수업 현황");
  await step(t, "종이 작품 일괄 등록", "paper");
  await works();
  const sheets = (await req(t, "read")).room.contests[0].works.filter(
    (w) => w.paper && !w.submitted,
  );
  assert.equal(sheets.length, 2);
  for (const paper of sheets)
    await req(t, "paperState", { work: paper.id, value: "회수" });
  await step(t, "새로고침", "read");
  await click(t, "400자 원고지");
  await t.locator("#output img").first().waitFor();
  assert.equal(await t.locator("#output section").count(), 4);
  assert.equal(
    await t
      .locator("#output img")
      .evaluateAll((imgs) => new Set(imgs.map((x) => x.src)).size),
    4,
  );
  await t.pdf({
    path: ".local/" + pre + "-paper.pdf",
    preferCSSPageSize: true,
  });
  await click(t, "닫기");
  console.log("paper scan, crop, QR & print passed");
  await step(t, "제출작 모두 승인", "approve");
  await click(t, "수업 현황");
  await step(t, "상호 심사 시작", "next");
  await step(t, "이전 단계", "back");
  await works();
  const v = (await req(t, "read")).room.contests[0];
  const k = v.tasks[room.roster[0].id][1];
  let back = v.works.find((w) => w.id === k);
  await t
    .getByRole("button", { name: "돌려주기" })
    .nth(v.works.indexOf(back))
    .click();
  await t.locator("span.tag").filter({ hasText: "작성 중" }).first().waitFor();
  await click(t, "수업 현황");
  await step(t, "상호 심사 시작", "next");
  await step(s, "대회 새로고침", "read");
  await s.locator(".coach summary").first().click();
  await click(s, "잘 썼다.");
  await snap(s, "practice");
  await click(s, /심사위원 활동/);
  await click(s, "심사표");
  await s.getByPlaceholder("가장 기억").waitFor();
  assert.equal(await s.locator(".marks").count(), 0);
  const current = (await req(t, "read")).room.contests[0];
  assert(!Object.values(current.tasks).flat().includes(k));
  console.log("return then resume passed on WebKit");
  for (const [id, keys] of Object.entries(current.tasks)) {
    if (!keys.length) continue;
    const actor = await chrome.newPage();
    try {
      await req(actor, "join", {
        pin: room.roster.find((x) => x.id === id).pin,
      });
      for (const work of keys)
        await req(actor, "review", {
          work,
          note: "따뜻한 첫 장면이 생각나요. " + work.slice(-5),
          seconds: 31,
          marks: [],
        });
    } finally {
      await actor.close();
    }
  }
  await step(t, "새로고침", "read");
  for (const width of [320, 360, 412, 768, 1366]) {
    await t.setViewportSize({ width, height: 768 });
    assert(
      await t.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "overflow " + width,
    );
  }
  await t.setViewportSize({ width: 1024, height: 576 });
  const panel = t.locator(".audit");
  await t.locator(".manage5 button").filter({ hasText: /^심사/ }).click();
  await panel.getByRole("button", { name: "첫 심사평 보기" }).click();
  await t.keyboard.press("ArrowDown");
  assert(await t.locator(".audit5:focus").count());
  await panel.scrollIntoViewIfNeeded();
  await snap(t, "audit");
  await click(t, /일반 평 [1-9]/);
  await step(t, /선택 승인/, "publishBatch");
  await click(t, "수업 현황");
  await step(t, "피드백 공개 · 되돌아보기", "next");
  const end = (await req(t, "read")).room.contests[0];
  assert.equal(end.stage, 6);
  assert.equal(end.ranks.length, 0);
  assert(end.reviews.every((v) => v.approved));
  await step(t, "대회 별도 보관", "storeContest");
  await click(t, "← 학급으로");
  await t.getByLabel("학기별 성장 기록").selectOption({ label: "연습 1학기" });
  await t.getByText("학급 전체 변화").click();
  await snap(t, "history");
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    pre,
    "batch approval, noncompetitive workflow, term history",
    health.version,
  );
} catch (err) {
  console.log(
    err.message.slice(0, 390),
    err.stack?.split("\n").slice(-2),
    errors,
  );
  for (const p of [s, t])
    console.log(
      (await p.locator("body").innerText()).slice(-200).replace(/\d{6,}/g, "…"),
    );
  process.exitCode = 1;
} finally {
  if (code) await req(t, "delete");
  if (signed) await req(t, "eraseAccount");
  await chrome.close();
  await mobile.close();
}
