import { z } from "zod";
import { randomBytes } from "node:crypto";
import type { Room, Contest, Work } from "./model";
import { genres, lines, revised } from "./classwork";
const key = z.string().regex(/^[a-f0-9]{20}$/);
const str = (n: number) => z.string().trim().max(n);
const policy = z.enum(["공개", "교사만", "수정 후"]);
const max = (n: number) => z.number().int().min(0).max(n);
export const guideSchema = z
  .object({
    subject: str(30),
    unit: str(90),
    standard: str(40),
    difficulty: str(10),
    maximum: max(18000),
    paragraphs: max(99),
    words: str(320),
    avoid: str(300),
    dialogue: z.boolean(),
    checks: str(450),
    reading: str(4500),
    link: str(600).refine((v) => {
      if (!v) return true;
      try {
        const url = new URL(v);
        return url.protocol === "https:" && !url.username && !url.password;
      } catch {
        return false;
      }
    }),
    media: z
      .array(
        z.object({
          id: key,
          name: str(95),
          type: z.enum(["application/pdf", "image/jpeg"]),
        }),
      )
      .max(4),
    score: policy,
    coach: max(5),
    tone: str(20),
    target: str(180),
    descriptors: z.array(str(500)).max(12),
  })
  .partial();
function need(
  ok: unknown,
  msg = "권한이나 수업 상태를 확인하세요.",
): asserts ok {
  if (!ok) throw Error(msg);
}
const uid = () => randomBytes(10).toString("hex");
export function classroomAction(r: Room, id: string, b: any) {
  const teacher = id === "teacher",
    a = b.action;
  if (
    ![
      "journal",
      "journalReply",
      "shelf",
      "scoreRelease",
      "secondNote",
      "bookComment",
      "moderateComment",
      "spotlight",
    ].includes(a)
  )
    return false;
  need(!r.archived);
  if (a === "journal") {
    need(!teacher);
    const delta = z
      .object({
        genre: str(20).refine((x) => genres.includes(x)),
        date: str(10).regex(/^\d{4}-\d\d-\d\d$/),
        title: str(90).min(1),
        body: str(5000).min(1),
        revision: max(100000),
        key: key.optional(),
      })
      .parse(b);
    const rows = ((r.journals ??= {})[id] ??= []),
      old = rows.find((x) => x.key === delta.key);
    need(
      delta.key ? old && old.revision === delta.revision : !delta.revision,
      "다른 창의 기록이 있습니다. 다시 열어 주세요.",
    );
    need(old || rows.length < 250, "한 학급에서 250편까지 작성할 수 있어요.");
    const entry = {
      ...delta,
      key: old?.key || uid(),
      at: Date.now(),
      revision: delta.revision + 1,
      shared: true,
    };
    if (old) Object.assign(old, entry);
    else rows.unshift(entry);
    return true;
  }
  if (a === "journalReply") {
    const j = r.journals?.[key.parse(b.sid)]?.find((x) => x.key === b.entry);
    need(teacher && j && j.revision === b.revision);
    j.reply = str(500).parse(b.text);
    return true;
  }
  if (a === "shelf") {
    need(!teacher);
    const v = z
      .object({
        title: str(80).min(1),
        subtitle: str(180),
        theme: max(4),
        order: z.array(key).min(1).max(200),
      })
      .parse(b.shelf);
    const ids = new Set([
      ...(r.journals?.[id] || []).map((x) => x.key),
      ...r.contests
        .filter((x) => !x.stored)
        .flatMap((c) =>
          c.works
            .filter((w) => w.author === id && w.submitted)
            .map((w) => w.id),
        ),
    ]);
    need(
      new Set(v.order).size === v.order.length &&
        v.order.every((x) => ids.has(x)),
      "내가 제출한 글만 선택하세요.",
    );
    (r.books ??= {})[id] = v;
    return true;
  }
  const c = r.contests.find((x) => x.id === b.cid);
  need(c && !c.stored);
  if (a === "scoreRelease") {
    need(teacher);
    (c.guide ??= {}).score = policy.parse(b.score);
    c.log.unshift(new Date().toISOString() + " 결과 표시 · " + b.score);
    return true;
  }
  const w = c.works.find((x) => x.id === b.work);
  need(w?.approved);
  if (a === "secondNote") {
    need(
      teacher && c.stage === 6 && revised(w) && w.revision === b.current,
      "수정된 원고를 다시 확인하세요.",
    );
    w.secondNote = { text: str(900).min(1).parse(b.text), at: Date.now() };
    return true;
  }
  const ex = r.exhibits?.[w.id];
  need(
    ex && c.stage >= 5 && ex.edition && ex.edition.stamp === b.stamp,
    "전시본이 변경되었습니다. 새로고침해 주세요.",
  );
  if (a === "spotlight") {
    need(teacher);
    ex.featured = !ex.featured;
    return true;
  }
  if (a === "bookComment") {
    need(!teacher && id !== w.author);
    const comments = (ex.comments ??= []);
    const previous = comments.find((x) => x.by === id),
      text = str(240).parse(b.text);
    if (!text) {
      ex.comments = comments.filter((x) => x.by !== id);
      return true;
    }
    const item = {
      by: id,
      id: uid(),
      work: w.id,
      text,
      at: Date.now(),
      approved: false,
    };
    if (previous) Object.assign(previous, item);
    else comments.push(item);
    return true;
  }
  need(teacher);
  const comment = ex.comments?.find((x) => x.id === b.comment);
  need(comment, "학생이 감상을 수정했습니다. 새로 읽어 주세요.");
  if (b.remove === true)
    ex.comments = ex.comments?.filter((x) => x !== comment);
  else comment.approved = b.publish === true;
  return true;
}
