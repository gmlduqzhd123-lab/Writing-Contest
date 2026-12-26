import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const base = process.env.TEST_URL || "http://127.0.0.1:3232";
const desktop = process.env.QA_DESKTOP === "1";
const pre =
  (process.env.TEST_URL ? "extended-live" : "extended-local") +
  (desktop ? "-pc" : "");
const chrome = await chromium.launch({ channel: "chrome" }),
  mobile = await webkit.launch();
const t = await chrome.newPage({ viewport: { width: 1024, height: 576 } }),
  s = desktop
    ? await chrome.newPage({ viewport: { width: 1280, height: 768 } })
    : await mobile.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
const guest = await chrome.newPage();
let signed2 = false;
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
  await t.locator("summary").filter({ hasText: "교과 글감" }).first().click();
  await click(t, /지금도 소리가/);
  await t.getByLabel(/필수 낱말과/).fill("바다");
  await t.getByLabel("함께 읽을 글").fill("바다에 갔던 날을 떠올려 보자.");
  await t.getByLabel("학생 글쓰기 코치").selectOption({ label: "5 · 퇴고" });
  await t
    .getByLabel("학생에게 점수와 수상 결과 표시")
    .selectOption({ label: "수정 후" });
  const img = await t.evaluate(async () => {
    await document.fonts.ready;
    const a = document.createElement("canvas");
    a.width = 840;
    a.height = 215;
    const p = a.getContext("2d");
    p.fillStyle = "#fff";
    p.fillRect(0, 0, a.width, a.height);
    p.fillStyle = "#111";
    p.font = '48px "Malgun Gothic", sans-serif';
    p.fillText("오늘은 바다에 갔습니다.", 45, 83);
    p.fillText("파도 소리가 들렸다.", 45, 164);
    return a.toDataURL("image/png").split(",")[1];
  });
  const file = {
    name: "여름.png",
    mimeType: "image/png",
    buffer: Buffer.from(img, "base64"),
  };
  await t.locator("details.next6 input[type=file]").first().setInputFiles(file);
  await btn(t, /여름.png 빼기/).waitFor();
  await t
    .locator("summary")
    .filter({ hasText: "교과 글감" })
    .first()
    .scrollIntoViewIfNeeded();
  await snap(t, "lesson");
  await t.locator("summary").filter({ hasText: "교과 글감" }).first().click();
  for (const name of [
    "다음 · 수업 시간",
    "다음 · 글감",
    "다음 · 심사",
    "다음 · 최종 확인",
    "이대로 수업 시작",
  ])
    await click(t, name);
  await t.locator("dialog.studioDialog .primary").click();
  await t.locator(".manage5").waitFor();
  const c = (await req(t, "read")).room.contests[0];
  cid = c.id;
  assert.equal(c.guide.coach, 5);
  assert.equal(c.guide.score, "수정 후");
  assert.equal(c.guide.media.length, 1);
  await req(s, "join", { pin: room.roster[0].pin });
  await s.goto(base);
  await click(s, "매일 글쓰기");
  await s.getByLabel("오늘의 제목").fill("나의 첫 기록");
  await s.getByLabel("오늘의 글").fill("기차를 타고 시골에 갔다.");
  await step(s, "선생님께 보내기", "journal");
  await s.locator("summary").filter({ hasText: "나의 첫 기록" }).waitFor();
  await snap(s, "daily");
  const sid = room.roster[0].id,
    entries = (await req(t, "read")).room.journals[sid];
  assert(!entries[0].body);
  const keys = [entries[0].key];
  assert(
    (await req(t, "journalTexts", { sid, keys })).items[0].body.includes(
      "기차",
    ),
  );
  await assert.rejects(req(s, "journalTexts", { sid, keys }));
  await req(t, "journalReply", {
    sid,
    entry: keys[0],
    revision: 1,
    text: "다음 편도 기대돼요.",
  });
  assert.equal(
    (await req(s, "read")).room.journals[sid][0].reply,
    "다음 편도 기대돼요.",
  );
  await click(s, "나의 출판사");
  await s.getByLabel("나의 첫 기록").check();
  await step(s, "내 책 저장", "shelf");
  await click(s, "다음 쪽");
  await snap(s, "publisher");
  await click(s, "전자책 인쇄 · PDF");
  await s.locator("#output section").last().waitFor();
  await s.locator("#printMenu button").last().click();
  await s.reload();
  await s.locator("summary").filter({ hasText: "1번 · 0편" }).first().click();
  await s.locator("summary").filter({ hasText: "표현 탐구" }).first().click();
  await click(s, "성장 보고서 인쇄 · PDF");
  assert((await s.locator("#output").innerText()).includes("나의 첫 기록"));
  await s.locator("#printMenu button").last().click();
  await s.reload();
  await click(s, desktop ? "작품 쓰기" : "글쓰기");
  await click(s, "여름.png 보기");
  await s.locator(".material6 img").waitFor();
  await s.getByPlaceholder("친구들이 모르는").fill("은하수");
  await s.locator(".writer-options select").first().selectOption({ index: 1 });
  await s.getByPlaceholder("작품 제목").fill("여름 이야기");
  await s.locator(".attachments5 summary").click();
  await s
    .locator(".attachments5 input[type=file]")
    .first()
    .setInputFiles([file, file]);
  await s
    .locator("summary")
    .filter({ hasText: "사진에서 한글 읽기 · 2장" })
    .click();

  await click(s, "사진 글자 인식");
  await s
    .getByText(/원본과 대조하고|사진을 확인한 뒤/)
    .waitFor({ timeout: 95000 });
  const text = await s
    .locator("textarea[aria-label*='쪽 ']")
    .evaluateAll((a) => a.map((x) => x.value));
  console.log("OCR", text);
  assert(
    text.length >= 4 && text.join(" ").includes("바다"),
    JSON.stringify(text),
  );
  await s.getByLabel("1쪽 1줄").fill("오늘은 바다에 갔습니다.");
  await snap(s, "reader");
  await click(s, "확인한 글로 원고 바꾸기");
  await s.getByText("원고에 넣었어요.").waitFor();
  assert((await s.locator(".manuscript").inputValue()).includes("바다"));
  await s.locator("summary").filter({ hasText: "생각을 여는 질문" }).click();
  await click(s, "5 · 퇴고");
  await s.getByText(/서버 저장 완료/).waitFor();
  await step(s, "작품 제출", "submit");
  const two = await chrome.newPage();
  await req(two, "join", { pin: room.roster[1].pin });
  await req(two, "submit", {
    pen: "초록별",
    title: "다른 작품",
    prompt: c.prompts[0],
    body: "바다에 놀러 갔다. 다음에도 또 가고 싶다. 물이 시원해서 기분이 좋았다. 정말 즐거웠다.",
    confirmed: true,
  });
  await req(two, "logout");
  const approved = await req(t, "approve", { all: true });
  const assigned = approved.room.contests[0].works.find(
    (w) => w.title === "여름 이야기",
  );
  await req(t, "next", { stage: 1 });
  await req(guest, "signup", { name: "qa" + randomUUID(), pass: randomUUID() });
  signed2 = true;
  const issued = await req(t, "teamInvite", {
    name: "심사",
    role: "외부 심사위원",
    works: [assigned.id],
  });
  const joined = await req(guest, "teamJoin", { token: issued.token });
  const m = joined.members[0],
    w = m.works[0];
  assert.equal(m.works.length, 1);
  assert(!JSON.stringify(m).includes("다른 작품"));
  assert(!w.author && !w.picture && !w.revision);
  await assert.rejects(req(guest, "teamJoin", { token: issued.token }));
  await assert.rejects(req(guest, "read"));
  await assert.rejects(req(s, "teamRead"));
  await assert.rejects(req(guest, "material", { file: c.guide.media[0].id }));
  await req(guest, "teamNote", {
    member: m.id,
    work: w.id,
    version: w.version,
    score: 90,
    text: "소리가 들리는 것 같아요.",
  });
  assert.equal((await req(t, "teamRead")).members[0].works[0].advice.score, 90);
  await req(t, "teamRevoke", { member: m.id });
  await assert.rejects(req(guest, "teamRead"));
  await req(s, "logout");
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    pre,
    status.version,
    "curriculum, missions, OCR, diary, publishing, scoped team",
  );
} catch (e) {
  for (const p of [s, t])
    console.log((await p.locator("body").innerText()).slice(-310));
  console.log(errors);
  throw e;
} finally {
  try {
    if (signed2) await req(guest, "eraseAccount");
    if (code) await req(t, "delete");
    if (signed) await req(t, "eraseAccount");
  } finally {
    await chrome.close();
    await mobile.close();
  }
}
