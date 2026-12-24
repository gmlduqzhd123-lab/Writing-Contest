import { preset } from "../lib/catalog";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:3232";
function actor(ip = "local") {
  let cookie = "";
  return async (action: string, b: any = {}, reject = false) => {
    const r = await fetch(base + "/api", {
      method: "POST",
      headers: { "x-real-ip": ip, cookie, "content-type": "application/json" },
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

assert.equal((await actor()("health")).local, true);
for (const n of [100, 300, 500]) {
  const classes: any[] = [];
  try {
    for (let i = 0; i < n / 25; i++) {
      const teacher = actor("192.0.2." + (n / 5 + i));
      await teacher("signup", { name: randomUUID(), pass: randomUUID() });
      const { room } = await teacher("addRoom", {
        name: "격리 시험",
        count: 25,
      });
      const code = room.code;
      classes.push({ room, teacher, code });
      const cid = (await teacher("create", { code, options: preset() })).room
        .contests[0].id;
      classes.at(-1).cid = cid;
      await teacher("next", { code, cid, stage: 0 });
    }
    const delays: number[] = [];
    const clients = classes.flatMap(({ room, code, cid }) =>
      room.roster.map((s, i) => async () => {
        const api = actor(
            "192.0.2." + (n / 5 + classes.findIndex((r) => r.code === code)),
          ),
          start = Date.now();
        const args = { code, cid };
        await api("join", { code, pin: s.pin });
        await api("draft", {
          ...args,
          title: "가상",
          body: "저장",
          pen: "참가" + i,
          prompt: preset().prompts[0],
        });
        const { tag } = await api("sync", args);
        const result = await api("sync", { ...args, tag });
        assert(result.tag);
        delays.push(Date.now() - start);
      }),
    );
    const out = await Promise.allSettled(clients.map((f) => f()));
    const errors = out.filter((x) => x.status === "rejected");
    if (errors.length) console.log(errors[0]);
    assert.equal(errors.length, 0);
    for (const { teacher, code } of classes)
      assert.equal(
        (await teacher("read", { code })).room.contests[0].works.length,
        25,
      );
    console.log(
      "PASS",
      n,
      "sessions, join + save + sync x2, p95 ms",
      delays.sort((a, b) => a - b)[Math.ceil(n * 0.95) - 1],
    );
  } finally {
    for (const { teacher, code } of classes) {
      await teacher("delete", { code });
      await teacher("eraseAccount");
    }
  }
}
