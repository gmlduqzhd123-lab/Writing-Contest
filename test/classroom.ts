import { preset } from "../lib/catalog";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:3232";
function actor() {
  let cookie = "";
  return async (action: string, b: any = {}, reject = false) => {
    const r = await fetch(base + "/api", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ ...b, action }),
    });
    const res = await r.json();
    if (reject) {
      assert(!r.ok);
      return;
    }
    assert(r.ok, action + " " + JSON.stringify(res.error));
    cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
    return res;
  };
}
const teachers = [actor(), actor(), actor()];
assert.equal(
  (await actor()("health")).local,
  true,
  "로컬 저장소로 실행된 서버에서만 시험하세요.",
);
async function setup(t) {
  await t("signup", { name: "qa" + randomUUID(), pass: randomUUID() });
  const { room } = await t("addRoom", { name: "가상 학급", count: 30 });
  const code = room.code;
  const cid = (await t("create", { code, options: preset() })).room.contests[0]
    .id;
  const args = { code, cid };
  await t("next", { ...args, stage: 0 });
  const clients = room.roster.map(() => actor());
  await Promise.all(
    clients.map(async (f, i) => {
      const result = await f("join", { code, pin: room.roster[i].pin });
      assert.equal(result.room.roster.length, 1);
      await f("submit", {
        ...args,
        title: "이야기" + i,
        prompt: preset().prompts[0],
        pen: "가상작가" + i,
        body: "가상자료입니다.",
      });
    }),
  );
  const out = await t("approve", { ...args, all: true });
  assert(out.room.contests[0].works.length === 30);
  await t("next", { ...args, stage: 1 });
  return { clients, args };
}
async function main() {
  const rooms = await Promise.all(teachers.map(setup));
  console.log(
    "90 students in 3 rooms joined concurrently, all works preserved",
  );
  const { clients, args } = rooms[0];
  const t = teachers[0];
  await teachers[1]("read", args, true);
  await clients[3]("next", { ...args, stage: 2 }, true);
  await Promise.all(
    clients.map(async (f, i) => {
      const { room } = await f("read", args);
      const c = room.contests[0];
      for (const id of c.tasks[room.roster[0].id]) {
        await f("review", {
          ...args,
          work: id,
          marks: [10, 9, 9, 9, 8],
          note: "좋은 이야기입니다. " + i,
          seconds: 22,
        });
      }
    }),
  );
  const c = (await t("next", { ...args, stage: 2 })).room.contests[0];
  assert.equal(c.reviews.length, 900);
  for (const w of c.works)
    await t("review", {
      ...args,
      work: w.id,
      marks: [10, 10, 10, 10, 10],
      note: "교사 심사 완료",
    });
  const results = (await t("next", { ...args, stage: 3 })).room.contests[0];
  assert(
    results.ranks.every(
      (x) => x.percent === 93 && x.received === 29 && x.missing === 0,
    ),
  );
  console.log(
    "900 reviews + 30 teacher scores, 93/100 each, cross-room checks passed",
  );
  for (const [i, r] of rooms.entries()) {
    await teachers[i]("delete", r.args);
    await teachers[i]("eraseAccount");
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
