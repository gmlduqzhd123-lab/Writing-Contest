import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { preset } from "../lib/catalog.ts";
import { mkdir } from "node:fs/promises";
const base = "http://127.0.0.1:3232";
await mkdir(".local", { recursive: true });
const b = await chromium.launch({ channel: "chrome" }),
  m = await webkit.launch();
const t = await b.newPage({ viewport: { width: 1024, height: 576 } }),
  s = await m.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
const click = (p, n) =>
  p
    .getByRole("button", { name: n, exact: typeof n === "string" })
    .first()
    .click();
let code, cid;
const errors = [];
for (const p of [t, s]) {
  await automateDialogs(p, () => "작품 제출에 도움이 필요해요");
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept("작품 제출에 도움이 필요해요"));
}
async function api(p, action, data = {}) {
  const result = await p.request.post(base + "/api", {
    data: { action, code, cid, ...data },
  });
  const body = await result.json();
  assert(result.ok(), action + " " + body.error);
  return body;
}
async function snap(p, n) {
  await p.evaluate(() => document.fonts.ready);
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    n + " overflow",
  );
  await p.screenshot({ path: ".local/lesson-" + n + ".png" });
}
try {
  assert((await api(t, "health")).local);
  await api(t, "signup", { name: "qa" + randomUUID(), pass: randomUUID() });
  const { room } = await api(t, "addRoom", {
    name: "우리 반 문학제",
    count: 30,
  });
  code = room.code;
  const { room: r } = await api(t, "create", {
    options: {
      ...preset(),
      format: "기본 심사",
      judging: "무작위 심사",
      count: 5,
      self: false,
    },
  });
  cid = r.contests[0].id;
  await api(t, "next", { stage: 0 });
  await t.goto(base);
  await click(t, /우리 반 문학제/);
  await click(t, "대회 관리");
  await click(t, "전자칠판");
  await t.locator(".stage .qr").waitFor();
  const rect = await t.getByRole("button", { name: "글감 보기" }).boundingBox();
  assert(rect.y + rect.height <= 576);
  await snap(t, "board");
  await click(t, "입장 QR 확대");
  await snap(t, "qr");
  await click(t, "닫기");
  await click(t, "← 대회 관리");
  await api(s, "join", { pin: room.roster[0].pin });
  await s.goto(base);
  await click(s, "손들기 · 도움 요청");
  await t.locator(".seats .signal").waitFor();
  await t.locator(".live").evaluate((el) => el.scrollIntoView());
  await snap(t, "teacher");
  await t.locator(".seats .signal").click();
  await click(t, "개별 안내");
  await s.getByText(/선생님 말씀/).waitFor();
  await click(s, "작품 쓰기");
  await s.getByPlaceholder("친구들이 모르는").fill("하늘");
  await s.locator("select").selectOption({ index: 1 });
  await click(s, "생각 정리");
  await s.locator(".plan-grid textarea").first().fill("도서관");
  await snap(s, "plan");
  await click(s, "생각 정리");
  await s.getByPlaceholder("작품 제목").fill("파란 새");
  await s.locator(".manuscript").fill("봄을 기다립니다.");
  await s.getByText(/서버 저장 완료/).waitFor();
  await s.context().setOffline(true);
  await s.locator(".manuscript").fill("오프라인에서 이어 쓴 문장");
  await s.waitForTimeout(1700);
  await s.context().setOffline(false);
  await s.getByText(/서버 저장 완료/).waitFor();
  assert.equal(
    (await api(t, "read")).room.contests[0].works[0].body,
    "오프라인에서 이어 쓴 문장",
  );
  await click(s, "작품 제출");
  await s.getByText(/제출 완료/).waitFor();
  const papers = (await api(t, "paper")).room.contests[0].works.filter(
    (w) => w.paper && !w.submitted,
  );
  for (const w of papers)
    await api(t, "paperState", { work: w.id, value: "회수" });
  await api(t, "approve", { all: true });
  await api(t, "next", { stage: 1 });
  await click(s, "대회 새로고침");
  await click(s, /심사위원 활동/);
  await click(s, "심사표");
  await s.getByPlaceholder("가장 기억").fill("다시 보이는 심사평");
  await s.locator(".marks").first().locator("button").last().click();
  const sel = s.getByLabel("심사 작품"),
    key = await sel.inputValue();
  await sel.selectOption({ index: 1 });
  await s.waitForFunction(
    (k) =>
      document.querySelector('select[aria-label="심사 작품"]')?.value !== k &&
      document.querySelector("textarea")?.value === "",
    key,
  );
  await sel.selectOption(key);
  await s.waitForFunction(
    (k) =>
      document.querySelector('select[aria-label="심사 작품"]')?.value === k &&
      document.querySelector("textarea")?.value === "다시 보이는 심사평",
    key,
  );
  await click(s, "심사표");
  await s.waitForFunction(
    () => document.querySelector("textarea")?.value === "다시 보이는 심사평",
  );
  assert.equal(await s.locator(".marks .primary").count(), 1);
  await snap(s, "review");
  await s
    .getByText(/자동 저장/)
    .first()
    .waitFor();
  const sync = await api(s, "sync");
  const delta = await api(s, "sync", { tag: sync.tag });
  assert(!delta.room);
  assert.deepEqual(delta.patch, {});
  await api(t, "logoutAll");
  await s
    .getByText("학생 참가하기", { exact: false })
    .first()
    .waitFor({ timeout: 34000 });
  assert.deepEqual(errors, []);
  console.log(
    "PASS · 30 seats, QR, stream, individual help, offline restore, scoring draft, empty delta, forced sign out",
  );
} finally {
  if (code) {
    await api(t, "delete").catch(() => {});
    await api(t, "eraseAccount").catch(() => {});
  }
  await b.close();
  await m.close();
}
