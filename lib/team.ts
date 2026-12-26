import { randomBytes } from "node:crypto";
import { z } from "zod";
import { hash, change, get } from "./store";
import type { Room, Work } from "./model";
type Advice = { text: string; score?: number; at: number; version: string };
type Member = {
  id: string;
  cid: string;
  role: string;
  name: string;
  until: number;
  key?: string;
  user?: string;
  works: string[];
  notes: Record<string, Advice>;
};
const key = z.string().regex(/^[0-9a-f]{20}$/);
const uid = () => randomBytes(10).toString("hex");
const storage = (r: Room) => "example_team-" + hash(r.owner + "/" + r.code);
function need(v: unknown): asserts v {
  if (!v)
    throw Error(
      "담당 수업, 초대 번호, 이용 기간 또는 변경된 작품을 확인하세요.",
    );
}
export async function clearTeam(r: Room) {
  const k = storage(r);
  if (await get(k)) await change(k, () => null);
}
function stamp(w: Work, role: string) {
  return hash(
    JSON.stringify([w.title, w.body, role === "협력교사" ? w.revision : ""]),
  );
}
export async function team(r: Room, teacher: string, b: any) {
  need(r && !r.archived && teacher);
  const account = await get("account_" + teacher);
  need(account && !account.demo);
  const own = r.owner === teacher,
    k = storage(r),
    now = Date.now(),
    a = b.action;
  let handle = account.teamHandle;
  if (!own && !handle) {
    need(a === "teamJoin");
    const saved = await change("account_" + teacher, (v) => {
      need(v);
      v.teamHandle ??= uid();
      return v;
    });
    handle = saved.teamHandle;
  }
  const contest = (id: string) =>
    r.contests.find((c) => !c.stored && c.id === id);
  const active = (v: Member[]) =>
    v.filter((m) => m.until > now && contest(m.cid));
  let members: Member[],
    token = "";
  if (a === "teamRead") members = active((await get(k)) || []);
  else {
    if (a === "teamInvite") token = randomBytes(12).toString("hex");
    members = await change(k, (v: Member[] | null) => {
      const list = active(v || []);
      if (own) {
        const c = contest(b.cid);
        need(c);
        if (a === "teamRevoke") {
          need(list.some((m) => m.cid === c.id && m.id === b.member));
          return list.filter((m) => m.id !== b.member);
        }
        need(a === "teamInvite" && list.length < 50);
        const works = z.array(key).max(100).parse(b.works);
        need(
          works.every((id) =>
            c.works.some((w) => w.id === id && w.submitted && w.approved),
          ),
        );
        const member: Member = {
          id: uid(),
          cid: c.id,
          name: z.string().trim().min(1).max(30).parse(b.name),
          role: z.enum(["협력교사", "외부 심사위원"]).parse(b.role),
          key: hash(token),
          until: now + 7 * 86400000,
          works,
          notes: {},
        };
        return [...list, member];
      }
      if (a === "teamJoin") {
        const digest = hash(
          z
            .string()
            .regex(/^[a-f0-9]{24}$/)
            .parse(b.token),
        );
        const slot = list.find((m) => !m.user && m.key === digest);
        need(slot);
        slot.user = handle;
        delete slot.key;
        return list;
      }
      need(a === "teamNote");
      const m = list.find((x) => x.id === b.member && x.user === handle);
      need(m);
      const c = contest(m.cid),
        w = c?.works.find((x) => x.id === b.work);
      need(
        c &&
          c.stage >= 2 &&
          w?.submitted &&
          w.approved &&
          (!m.works.length || m.works.includes(w.id)) &&
          b.version === stamp(w, m.role),
      );
      const text = z.string().trim().min(1).max(800).parse(b.text);
      m.notes[w.id] = {
        text,
        version: b.version,
        at: now,
        ...(m.role === "외부 심사위원"
          ? { score: z.number().int().min(0).max(100).parse(b.score) }
          : {}),
      };
      return list;
    });
  }
  if (own) need(contest(b.cid));
  const result = members
    .filter((m) => (own ? m.cid === b.cid : m.user === handle))
    .map((m) => {
      const c = contest(m.cid)!;
      const works =
        c.stage >= 2
          ? c.works
              .filter(
                (w) =>
                  w.approved &&
                  w.submitted &&
                  (!m.works.length || m.works.includes(w.id)),
              )
              .map((w, i) => {
                const version = stamp(w, m.role);
                return {
                  id: w.id,
                  number: i + 1,
                  title: w.title,
                  body: own ? undefined : w.body,
                  revision:
                    !own && m.role === "협력교사" ? w.revision : undefined,
                  version,
                  advice:
                    m.notes[w.id]?.version === version
                      ? m.notes[w.id]
                      : undefined,
                };
              })
          : [];
      return {
        id: m.id,
        name: m.name,
        active: !!m.user,
        role: m.role,
        until: m.until,
        title: c.name,
        rubric: c.rubric.map(({ label, max }) => ({ label, max })),
        works,
        assigned: m.works.length,
      };
    });
  if (!own) need(result.length);
  return { members: result, token };
}
