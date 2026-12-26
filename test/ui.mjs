import { automateDialogs } from "./dialog.mjs";
import { chromium, webkit } from "@playwright/test";
import { strict as assert } from "node:assert";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
const base = process.env.TEST_URL || "http://127.0.0.1:3232";
const b = await chromium.launch({ channel: "chrome" }),
  mob = process.env.NO_WEBKIT ? b : await webkit.launch();
const errors = [];
const create = async (browser, width, height, mobile = false) => {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    acceptDownloads: true,
  });
  p.on("pageerror", (e) => {
    console.log("PAGEERROR", e.message);
    errors.push(e.message);
  });
  p.on("dialog", async (d) =>
    d.accept(d.type() === "prompt" ? code : undefined),
  );
  await automateDialogs(p, () => code);
  p.setDefaultTimeout(24000);
  return p;
};
const t = await create(b, 1366, 768),
  s = await create(mob, 390, 844, true),
  u = await create(b, 768, 1024, true);
const pre = base.includes("127.0.0.1") ? "local" : "live";
await fs.mkdir(".local", { recursive: true });
const shot = async (p, label) => {
  await p.evaluate(() => document.fonts.ready);
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "overflow " + label,
  );
  await p.screenshot({ path: ".local/" + pre + label + ".png" });
};
const click = (p, name) =>
  p
    .getByRole("button", {
      name,
      exact: !["선생님 시작하기", "학생 참가하기"].includes(name),
    })
    .first()
    .click();
const visible = (p, txt) =>
  p.getByText(txt, { exact: false }).first().waitFor();
const fill = (p, label, text) => p.getByPlaceholder(label).fill(text);
async function save(label, file) {
  const task = t.waitForEvent("download");
  await click(t, label);
  await (await task).saveAs(".local/" + pre + file);
}
const account = "qa" + randomUUID().slice(0, 12),
  pass = randomUUID();
let code,
  done = false;
try {
  await t.goto(base);
  await visible(t, "학생 참가하기");
  await shot(t, "home");
  await click(t, "선생님 시작하기");
  await click(t, "처음 오셨나요? 계정 만들기");
  await fill(t, "3자 이상", account);
  await fill(t, "8자 이상", pass);
  await click(t, "계정 만들기");
  await fill(t, "예) 엽쌤스쿨", "별밤 문학반");
  await t.locator("input[type=number]").fill("2");
  await click(t, "학급 만들기");
  await visible(t, "학급 관리");
  await shot(t, "class");
  code = await t.locator(".join strong").innerText();
  await click(t, "학급 관리");
  const pins = [];
  assert(!(await t.locator(".item b").first().innerText()).match(/\d{8}/));
  for (const item of await t.locator(".item").all()) {
    await item.getByText("번호 확인").click();
    pins.push((await item.locator("b").first().innerText()).match(/\d{8}/)[0]);
    const resp = t.waitForResponse(
      (r) =>
        r.url().endsWith("/api") &&
        r.request().postData()?.includes('"consent"'),
    );
    await item.getByRole("checkbox", { name: "작품집 수록 동의 확인" }).click();
    assert((await resp).ok());
    await item.locator("input:checked").waitFor();
  }
  const backup = await t.request.post(base + "/api", {
    data: { action: "backup", code },
  });
  assert(backup.ok());
  await t.request.post(base + "/api", {
    data: { action: "newStudent", code, name: "백업확인" },
  });
  const { preview } = await (
    await t.request.post(base + "/api", {
      data: { action: "previewRestore", slot: "manual", code },
    })
  ).json();
  assert.deepEqual(preview.before.slice(0, 1), [3]);
  const restored = await t.request.post(base + "/api", {
    data: { action: "restore", code, stamp: preview.stamp },
  });
  assert.equal((await restored.json()).room.roster.length, 2);
  await click(t, "← 학급으로");
  await click(t, "대회 만들기");
  await click(t, "상세 설정");
  await click(t, "장기 대회 · 전원 심사");
  await t.getByLabel("선생님이 승인한 한 줄 평만 공개").uncheck();
  await visible(t, "대회 개최");
  await shot(t, "editor");
  await click(t, "대회 개최");
  await visible(t, "글쓰기 시작");
  await click(t, "글쓰기 시작");
  await visible(t, "상호 심사 시작");
  console.log("Teacher class & contest created");
  for (const [i, p] of [s, u].entries()) {
    await p.goto(base);
    await visible(p, "학생 참가하기");
    await shot(p, "home" + i);
    if (i === 0) {
      await p.goto(base + "/?join=" + code);
      await p.getByPlaceholder("학급 코드").waitFor();
      assert.equal(await p.getByPlaceholder("학급 코드").inputValue(), code);
    } else {
      await click(p, "학생 참가하기");
      await fill(p, "학급 코드", code);
    }
    await fill(p, "8자리 숫자", pins[i]);
    await click(p, "작가실 입장");
    await click(p, "작품 쓰기");
    await fill(p, "친구들이 모르는", "별빛" + i);
    await p.locator("select").selectOption({ index: i + 1 });
    await fill(p, "작품 제목", "우리 반의 하루 " + i);
    await fill(
      p,
      "어떤 일이",
      "오늘은 조용한 아침이었다. 창문으로 작은 새 한 마리가 들어왔다. 친구들과 창문을 열어주었다.",
    );
    if (i === 1) {
      const buffer = await sharp({
        create: { width: 500, height: 200, channels: 3, background: "#a2cbd8" },
      })
        .jpeg()
        .toBuffer();
      await p
        .locator("input[type=file]")
        .setInputFiles({ name: "art.jpg", mimeType: "image/jpeg", buffer });
      await visible(p, "사진을 첨부");
    }
    await visible(p, "서버 저장 완료");
    await shot(p, "draft" + i);
    await p.reload();
    await click(p, "이어서 쓰기");
    assert((await p.locator(".manuscript").inputValue()).includes("창문으로"));
    await click(p, "작품 제출");
    await visible(p, "제출 완료 ·");
    console.log("submitted & restored", i);
  }
  await click(t, "새로고침");
  await t
    .locator(".manage5 button")
    .filter({ hasText: /^작품/ })
    .first()
    .click();
  await click(t, "제출작 모두 승인");
  await t.getByText("승인 완료").first().waitFor();
  await click(t, "수업 현황");
  await click(t, "상호 심사 시작");
  await visible(t, "교사 채점하기");
  await shot(t, "admin");
  for (const [i, p] of [s, u].entries()) {
    await click(p, "대회 새로고침");
    await p.getByRole("button", { name: /심사위원 활동/ }).click();
    await shot(p, "review" + i);
    for (let j = 0; j < 2; j++) {
      if (
        await p.getByRole("button", { name: "심사표", exact: true }).isVisible()
      )
        await click(p, "심사표");
      await p.locator(".marks").first().waitFor();
      for (const m of await p.locator(".marks").all())
        await m.locator("button").last().click();
      await fill(p, "가장 기억", "친구의 행동이 기억에 남아요. " + j);
      await p.getByRole("button", { name: /심사 완료 ·/ }).click();
      if (!j)
        await p
          .getByPlaceholder("가장 기억")
          .filter({ visible: true })
          .evaluate(async (el) => {
            for (let n = 0; el.isConnected && n < 80; n++)
              await new Promise((r) => setTimeout(r, 80));
          })
          .catch(() => {});
    }
    await visible(p, "나의 성장 기록");
  }
  console.log("4 anonymous reviews completed");
  await click(t, "새로고침");
  await visible(t, "4 / 4");
  await click(t, "교사 심사로");
  await visible(t, "결과 확정");
  await click(t, "교사 채점하기");
  for (let j = 0; j < 2; j++) {
    await t.locator("input[type=number]").first().waitFor();
    for (const el of await t.locator("input[type=number]").all())
      await el.fill("9");
    if (!j) {
      const ai = t
        .locator("summary")
        .filter({ hasText: "AI 첨삭 초안" })
        .first();
      await ai.click();
      await click(t, "첨삭 초안 만들기");
      const draft = t.getByLabel("초안 확인과 수정").first();
      assert((await draft.inputValue()).length > 10);
      await draft.fill("검토 후 직접 수정한 교사 의견");
      await click(t, "검토한 초안 넣기");
      assert.equal(
        await t.getByPlaceholder("가장 기억").inputValue(),
        "검토 후 직접 수정한 교사 의견",
      );
      await ai.click();
    }
    await fill(t, "가장 기억", "마지막 문장이 특히 좋았습니다. " + j);
    await t.getByRole("button", { name: /심사 완료 ·/ }).click();
    if (!j)
      await t.waitForFunction(() => !document.querySelector("textarea")?.value);
  }
  await click(t, "결과 확정");
  await visible(t, "시상식 공개");
  await click(t, "결과 분석 · 출력");
  await visible(t, "학급 평균 97점");
  await save("엑셀 성적표", "ratings.xlsx");
  await save("결과표 HWPX", "report.hwpx");
  await click(t, "개인 결과표 PDF");
  await visible(t, "인쇄 · PDF 저장");
  await t.pdf({
    path: ".local/" + pre + "report.pdf",
    preferCSSPageSize: true,
  });
  await click(t, "닫기");
  await click(t, "← 대회 관리");
  await click(t, "시상식 공개");
  await visible(t, "되돌아보기 시작");
  await t.setViewportSize({ width: 1024, height: 576 });
  await click(t, "전자칠판");
  await click(t, "시상식 시작");
  await visible(t, "작가님");
  await t.waitForTimeout(500);
  await shot(t, "board");
  await click(t, "← 대회 관리");
  await click(t, "되돌아보기 시작");
  await visible(t, "대회 별도 보관");
  await click(t, "인쇄·작품집");
  await visible(t, "작품집 만들기");
  await click(t, "수업 현황");
  await click(s, "대회 새로고침");
  await click(s, "내 결과 · 되돌아보기");
  await s.locator("textarea").first().fill("따뜻한 느낌이 들었다.");
  await s.locator("textarea").last().fill("고쳐 쓴 문장입니다.");
  await click(s, "되돌아보기 저장");
  await visible(s, "고친 글과 생각");
  await click(t, "새로고침");
  await t.waitForTimeout(700);
  await click(t, "인쇄·작품집");
  await click(t, "작품집 만들기");
  for (const row of await t.locator(".proofread").all()) {
    await row.locator("summary").first().click();
    await row.getByRole("button", { name: "검수 확인" }).click();
    await row.getByText("검수 취소").waitFor();
  }
  await save("작품집 HWPX", "book.hwpx");
  await click(t, "작품집 PDF · 인쇄");
  await visible(t, "인쇄 · PDF 저장");
  await t
    .locator("#output")
    .getByText("판권지", { exact: true })
    .first()
    .waitFor();
  await t.pdf({ path: ".local/" + pre + "book.pdf", preferCSSPageSize: true });
  await click(t, "닫기");
  await click(t, "← 학급으로");
  await click(t, "학급 관리");
  await click(t, "학급 영구 삭제");
  await visible(t, "첫 학급을 만들면");
  await t.request.post(base + "/api", { data: { action: "eraseAccount" } });
  done = true;
  assert.equal(errors.length, 0);
  console.log("PASS", pre, "desktop, mobile, tablet, board and exports");
} catch (e) {
  console.log("ERROR", e.message.slice(0, 500));
  for (const [i, p] of [t, s, u].entries())
    console.log(
      i,
      (await p.locator("body").innerText())
        .replace(/\d{8}/g, "...")
        .slice(-240),
    );
  process.exitCode = 1;
} finally {
  if (!done && code)
    await t.request
      .post(base + "/api", { data: { action: "delete", code } })
      .catch(() => {});
  if (!done && code)
    await t.request
      .post(base + "/api", { data: { action: "eraseAccount" } })
      .catch(() => {});
  await b.close();
  if (b !== mob) await mob.close();
}
