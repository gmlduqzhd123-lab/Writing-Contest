"use client";
import { useState as state, useEffect as effect, useRef } from "react";
import {
  bands,
  bandOf,
  syllabus,
  subjects,
  planSteps,
  makeRubric,
  mission,
  rubricHints,
  genres,
  seeds,
  vocabulary,
  revised,
} from "../lib/classwork";
import { units } from "../lib/model";
import { printPages } from "./output";
import { askFirst } from "./dialogs";
import { saveLocal, dropLocal, readLocal } from "../lib/vault";

export async function call6(action: string, b: any) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...b, action }),
  });
  const d = await res.json();
  if (!res.ok) throw Error(d.error || "다시 시도해 주세요.");
  return d;
}
function Choice({ label, value, items, set }: any) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function Release({ score, change }: any) {
  return (
    <Choice
      label="학생에게 점수와 수상 결과 표시"
      value={score || "공개"}
      items={["공개", "수정 후", "교사만"]}
      set={change}
    />
  );
}
async function fileData(file: File) {
  if (file.type === "application/pdf" && file.size <= 2097152)
    return new Promise<string>((ok, fail) => {
      const f = new FileReader();
      f.onload = () => ok(String(f.result));
      f.onerror = () => fail(Error("파일을 열지 못했습니다."));
      f.readAsDataURL(file);
    });
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12582912)
    throw Error("2MB 이하 PDF 또는 12MB 이하 사진을 선택하세요.");
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas"),
    k = Math.min(1, 1450 / Math.max(img.width, img.height));
  canvas.width = img.width * k;
  canvas.height = img.height * k;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}
export function LessonTools({ r, o, put }: any) {
  const g = o.guide || {},
    [band, b] = state(bands[bandOf(r.grade)]),
    [sub, s] = state(g.subject || "국어"),
    [term, t] = state(""),
    [level, l] = state(g.difficulty || "기본"),
    [info, status] = state(""),
    [busy, wait] = state(false),
    [sets, save] = state<any[]>([]);
  const key = "rubrics6." + r.owner;
  effect(() => {
    try {
      save(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch {}
  }, [key]);
  function update(v: any, more = {}) {
    put({ ...o, ...more, guide: { ...g, ...v } });
  }
  const field = (label: string, k: string, n: number, multi = false) => {
    const props = {
      value: g[k] || "",
      maxLength: n,
      onChange: (e) => update({ [k]: e.target.value }),
    };
    return (
      <label>
        {label}
        {multi ? <textarea rows={4} {...props} /> : <input {...props} />}
      </label>
    );
  };
  const list = syllabus.filter(
    (x) =>
      x.band === band &&
      x.subject === sub &&
      [x.title, x.unit, x.standard, x.target].join(" ").includes(term.trim()),
  );
  const choose = (x: any) => {
    const i = bands.indexOf(band),
      j = ["도움", "기본", "도전"].indexOf(level);
    update(
      {
        subject: sub,
        unit: x.unit,
        standard: x.standard,
        difficulty: level,
        target: x.target,
        descriptors: [],
        paragraphs: i + (j === 2 ? 2 : j),
        coach: g.coach ?? 0,
      },
      {
        name: x.title,
        kind: x.kind,
        rule: x.target,
        prompts: x.prompts,
        words: [20, 90, 180][i] * (j + 1),
        sentences: (i + 1) * (j + 1),
        rubric: makeRubric(x.kind, band, x.target),
        policy: o.policy || "권장형",
      },
    );
  };
  async function upload(f: File) {
    wait(true);
    status("자료 준비 중…");
    try {
      const d = await call6("teachingFile", {
        actor: "teacher",
        code: r.code,
        data: await fileData(f),
        name: f.name.slice(-95),
      });
      update({ media: [...(g.media || []), d.file] });
      status("첨부했습니다. 수업을 저장하면 학생에게 보여요.");
    } catch (e: any) {
      status(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="panel next6">
      <summary>
        교과 글감 · 쓰기 미션 · 수업 자료{" "}
        {g.subject && " / " + g.subject + " " + g.unit}
      </summary>
      <div className="stack">
        <h3>교과 글쓰기</h3>
        <div className="grid6">
          <Choice label="학년군" items={bands} value={band} set={b} />
          <Choice label="연계 교과" items={subjects} value={sub} set={s} />
          <Choice
            label="쓰기 난이도"
            items={["도움", "기본", "도전"]}
            value={level}
            set={l}
          />
          <label>
            단원·국어 성취기준 검색
            <input value={term} onChange={(e) => t(e.target.value)} />
          </label>
        </div>
        <small>
          선택하면 주제와 글감 5개, 분량, 평가 기준이 바뀝니다. 난이도는 분량과
          문단 수에 반영돼요.
        </small>
        <div className="grid6">
          {!list.length && "해당 교과에서 검색어를 바꿔 보세요."}
          {list.map((x) => (
            <button
              key={x.unit}
              className="pick6"
              type="button"
              onClick={() => choose(x)}
              aria-pressed={o.name === x.title}
            >
              <small>
                {x.unit} · {x.standard}
              </small>
              <strong>{x.title}</strong>
              <span>{x.target}</span>
            </button>
          ))}
        </div>
        {field("학습 목표", "target", 180)}
        <div className="row">
          <button
            type="button"
            onClick={() =>
              printPages(o.name, [
                [
                  o.name,
                  r.grade + "학년    이름 ______________",
                  g.standard || "",
                  g.target || o.rule,
                  g.reading || "",
                  ...o.prompts,
                  ...planSteps(o.kind).map(
                    (x, i) =>
                      i + 1 + ". " + x + "\n\n_____________________________\n",
                  ),
                  g.checks || "",
                ],
              ])
            }
          >
            활동지 인쇄 · PDF
          </button>
        </div>
        <h3>쓰기 미션</h3>
        <div className="grid6">
          {[
            ["최소 글자 수", "words", 10000],
            ["최대 글자 수", "maximum", 18000],
            ["최소 문장 수", "sentences", 500],
            ["최소 문단 수", "paragraphs", 99],
          ].map(([label, k, max]: any) => (
            <label key={k}>
              {label}
              <input
                type="number"
                min={0}
                max={max}
                placeholder="제한 없음"
                value={(["words", "sentences"].includes(k) ? o : g)[k] || ""}
                onChange={(e) => {
                  const n = Math.min(
                    max,
                    Math.max(0, Math.floor(+e.target.value)),
                  );
                  ["words", "sentences"].includes(k)
                    ? update({}, { [k]: n })
                    : update({ [k]: n });
                }}
              />
            </label>
          ))}
        </div>
        {field("필수 낱말과 횟수 (예시 바다:2, 파도)", "words", 320)}
        {field("줄여 쓸 표현 (쉼표로 구분)", "avoid", 300)}
        <label>
          <input
            type="checkbox"
            checked={!!g.dialogue}
            onChange={(e) => update({ dialogue: e.target.checked })}
          />{" "}
          큰따옴표로 대화 넣기
        </label>
        {field(
          "스스로 점검할 내용 (한 줄씩, 제출 제한 없음)",
          "checks",
          450,
          true,
        )}
        <Choice
          label="분량과 자동 미션 검사"
          items={["자율형", "권장형", "엄격형"]}
          value={o.policy || "자율형"}
          set={(policy) => update({}, { policy })}
        />
        <h3>읽기 자료</h3>
        {field("함께 읽을 글", "reading", 4500, true)}
        {field("참고 링크 (https://)", "link", 600)}
        <label>
          사진 또는 PDF 첨부 · 최대 4개
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={busy || g.media?.length >= 4}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
        </label>
        {g.media?.map((f) => (
          <button
            type="button"
            key={f.id}
            onClick={() =>
              update({ media: g.media.filter((x) => x.id !== f.id) })
            }
          >
            {f.name} 빼기
          </button>
        ))}
        <h3>피드백과 결과 공개</h3>
        <div className="grid6">
          <Release score={g.score} change={(score) => update({ score })} />
          <Choice
            label="학생 글쓰기 코치"
            value={
              [
                "사용 안 함",
                "1 · 시작",
                "2 · 구체화",
                "3 · 짜임",
                "4 · 독자",
                "5 · 퇴고",
              ][g.coach || 0]
            }
            items={[
              "사용 안 함",
              "1 · 시작",
              "2 · 구체화",
              "3 · 짜임",
              "4 · 독자",
              "5 · 퇴고",
            ]}
            set={(v) => update({ coach: parseInt(v) || 0 })}
          />
        </div>
        <small>
          코치는 질문만 제공합니다. 대회에서는 기본적으로 꺼져 있어요. 점수를
          감춰도 공개 단계에서 첨삭을 읽을 수 있어요.
        </small>
        <details>
          <summary>평가 기준 만들기 · 내 기준 보관함</summary>
          <div className="stack">
            <button
              type="button"
              onClick={() =>
                update(
                  { descriptors: [] },
                  { rubric: makeRubric(o.kind, r.grade, g.target || o.rule) },
                )
              }
            >
              학습 목표로 평가 기준 생성
            </button>
            {o.rubric.map((row, i) => (
              <div className="hint" key={i}>
                <div className="grid6">
                  {["label", "max"].map((k) => (
                    <label key={k}>
                      {k === "label" ? "기준 " + (i + 1) : "배점"}
                      <input
                        type={k === "label" ? "text" : "number"}
                        min={1}
                        max={200}
                        value={row[k]}
                        onChange={(e) =>
                          update(
                            {},
                            {
                              rubric: o.rubric.map((v, j) =>
                                i === j
                                  ? {
                                      ...v,
                                      [k]:
                                        k === "max"
                                          ? +e.target.value
                                          : e.target.value,
                                    }
                                  : v,
                              ),
                            },
                          )
                        }
                      />
                    </label>
                  ))}
                </div>
                <label>
                  보완 · 도달 · 우수 순으로 한 줄씩
                  <textarea
                    maxLength={500}
                    rows={3}
                    value={
                      g.descriptors?.[i] ?? rubricHints(row.label).join("\n")
                    }
                    onChange={(e) =>
                      update({
                        descriptors: o.rubric.map((v, j) =>
                          i === j
                            ? e.target.value
                            : (g.descriptors?.[j] ??
                              rubricHints(v.label).join("\n")),
                        ),
                      })
                    }
                  />
                </label>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const next = [
                  {
                    name: o.name,
                    rubric: o.rubric,
                    descriptors: g.descriptors || [],
                  },
                  ...sets.filter((v) => v.name !== o.name),
                ].slice(0, 20);
                try {
                  localStorage.setItem(key, JSON.stringify(next));
                  save(next);
                  status("이 기기에 저장했습니다.");
                } catch {
                  status("저장 공간을 확인하세요.");
                }
              }}
            >
              이 기기에 평가 기준 저장
            </button>
            {sets.map((x) => (
              <button
                key={x.name}
                type="button"
                onClick={() =>
                  update({ descriptors: x.descriptors }, { rubric: x.rubric })
                }
              >
                {x.name} 불러오기
              </button>
            ))}
          </div>
        </details>
        <span role="status">{info}</span>
      </div>
    </details>
  );
}
export function ResultsControl({ c, send }: any) {
  const [hint, set] = state("");
  return (
    <div className="row next6">
      <Release
        score={c.guide?.score}
        change={async (score) => {
          if (await send("scoreRelease", { score }))
            set("표시 방법을 저장했습니다.");
        }}
      />
      <small role="status">
        {hint ||
          "‘수정 후’는 초고를 고쳐 낸 학생에게만 본인 점수를 보여 줍니다."}
      </small>
    </div>
  );
}
function Attachment({ f, r, c, id }: any) {
  const [photo, show] = state(""),
    [err, say] = state("");
  return (
    <div>
      <button
        type="button"
        onClick={async () => {
          if (photo) return show("");
          try {
            const v = await call6("material", {
              code: r.code,
              actor: id,
              file: f.id,
              cid: c.id,
            });
            if (v.type === "application/pdf") {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob(
                  [Uint8Array.from(atob(v.data), (ch) => ch.charCodeAt(0))],
                  { type: v.type },
                ),
              );
              a.download = f.name;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 30000);
            } else show("data:image/jpeg;base64," + v.data);
          } catch (e: any) {
            say(e.message);
          }
        }}
      >
        {photo
          ? "닫기"
          : f.name + (f.type === "application/pdf" ? " 내려받기" : " 보기")}
      </button>
      {photo && <img src={photo} alt={f.name} />}
      {err}
    </div>
  );
}
export function Materials({ c, id, r }: any) {
  const g = c.guide;
  return (
    <details open className="panel next6 material6">
      <summary>
        수업 자료 · {g.subject} {g.unit}
      </summary>
      <div className="stack">
        <strong>{g.target}</strong>
        <p className="text6">{g.reading}</p>
        {g.link && /^https:\/\//i.test(g.link) && (
          <a href={g.link} target="_blank" rel="noreferrer">
            참고 자료 새 창에서 보기 ↗
          </a>
        )}
        {g.media?.map((f) => (
          <Attachment {...{ r, id, c, f }} key={f.id} />
        ))}
        <ol>
          {planSteps(c.kind).map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </div>
    </details>
  );
}
export function Missions({ c, v }: any) {
  const [done, tick] = state<string[]>([]);
  const checks = mission(c, v.body || "");
  const u = units(v.body || "");
  if (c.words)
    checks.unshift({
      name: u.chars + " / " + c.words + "자 이상",
      ok: u.chars >= c.words,
    });
  if (c.sentences)
    checks.unshift({
      name: u.lines + " / " + c.sentences + "문장 이상",
      ok: u.lines >= c.sentences,
    });
  const count = checks.filter(
    (x) => x.ok || (x.manual && done.includes(x.name)),
  ).length;
  return (
    <div className="next6">
      {!!checks.length && (
        <details open>
          <summary>
            쓰기 미션 {count} / {checks.length} · {c.policy || "자율형"}
          </summary>
          <progress max={checks.length} value={count} />
          <div className="row">
            {checks.map((x, i) =>
              x.manual ? (
                <label key={i}>
                  <input
                    type="checkbox"
                    checked={done.includes(x.name)}
                    onChange={(e) =>
                      tick(
                        e.target.checked
                          ? [...done, x.name]
                          : done.filter((v) => v !== x.name),
                      )
                    }
                  />
                  {x.name}
                </label>
              ) : (
                <span key={i} className={x.ok ? "ok6" : "tip6"}>
                  {x.ok ? "✓ " : "○ "}
                  {x.name}
                </span>
              ),
            )}
          </div>
        </details>
      )}
      <details>
        <summary>평가 기준 살펴보기</summary>
        {c.rubric.map((x, i) => (
          <div key={i}>
            <b>
              {x.label} · {x.max}점
            </b>
            <p className="text6">
              {c.guide.descriptors?.[i] || rubricHints(x.label).join("\n")}
            </p>
          </div>
        ))}
      </details>
    </div>
  );
}
const today = () => new Date(Date.now() + 32400000).toISOString().slice(0, 10);
function Reply({ j, send, sid }: any) {
  const [note, write] = state(j.reply || ""),
    [msg, say] = state("");
  return (
    <div className="stack">
      <label>
        선생님 답장
        <textarea
          maxLength={500}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button
        onClick={async () => {
          if (
            await send("journalReply", {
              sid,
              entry: j.key,
              revision: j.revision,
              text: note,
            })
          )
            say("답장을 저장했어요.");
        }}
      >
        답장 보내기
      </button>
      {msg}
    </div>
  );
}
async function getEntries(code: string, sid: string, keys: string[]) {
  const rows: any[] = [];
  for (let i = 0; i < keys.length; i += 30) {
    const d = await call6("journalTexts", {
      code,
      sid,
      actor: "teacher",
      keys: keys.slice(i, i + 30),
    });
    rows.push(...d.items);
  }
  return rows;
}
function DailyRow({ j, s, r, teacher, send, open }: any) {
  const [item, load] = state<any>(teacher ? null : j),
    [error, say] = state("");
  return (
    <details
      onToggle={async (e) => {
        if (!teacher || !e.currentTarget.open) return;
        try {
          const [v] = await getEntries(r.code, s.id, [j.key]);
          load(v);
          say("");
        } catch (e: any) {
          say(e.message);
        }
      }}
    >
      <summary>
        {j.date} · {teacher && s.name + " · "}
        {j.title}{" "}
        {teacher
          ? j.hasReply
            ? "· 답장 완료"
            : ""
          : j.reply
            ? "· 답장 도착"
            : ""}
      </summary>
      {error ||
        (!item ? (
          "불러오는 중…"
        ) : (
          <>
            <small>
              {item.genre} · {item.revision}번째 원고
            </small>
            <p className="text6">{item.body}</p>
            {teacher ? (
              <Reply key={item.revision} {...{ send, sid: s.id, j: item }} />
            ) : (
              <>
                {j.reply && (
                  <p className="hint text6">선생님 답장 · {j.reply}</p>
                )}
                <button onClick={() => open(j)}>이 글 고치기</button>
              </>
            )}
          </>
        ))}
    </details>
  );
}
export function Daily({ r, id, vault, send, go, guard }: any) {
  const teacher = id === "teacher",
    fresh = () => ({
      title: "",
      date: today(),
      genre: genres[0],
      body: "",
      revision: 0,
    });
  const [draft, write] = state<any>(fresh),
    [dirty, mark] = state(false),
    [ready, start] = state(false),
    [msg, say] = state(""),
    [filter, select] = state(""),
    [genre, category] = state(""),
    [pending, wait] = state(false);
  const key = "daily6." + r.code + "." + id,
    entries = r.roster
      .filter((s) => teacher || s.id === id)
      .flatMap((s) => (r.journals?.[s.id] || []).map((j) => ({ s, j })))
      .sort((a, b) => b.j.at - a.j.at);
  effect(() => {
    if (teacher) return;
    let alive = true;
    readLocal(key, vault)
      .then((v) => {
        if (v && alive) {
          write(v);
          mark(true);
          say("이 기기에 남은 글을 불러왔어요.");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) start(true);
      });
    return () => {
      alive = false;
    };
  }, [key, vault, teacher]);
  effect(() => {
    if (!dirty || teacher) return;
    const flush = async () => {
      try {
        await saveLocal(key, draft, vault);
        return true;
      } catch {
        return askFirst(
          "기기에 저장할 수 없어요. 작성하던 글을 두고 나갈까요?",
        );
      }
    };
    guard.current = flush;
    const timer = setTimeout(() => {
      saveLocal(key, draft, vault)
        .then(() => say("이 기기에 임시 저장했어요."))
        .catch(() =>
          say("기기 임시 저장 실패 · 선생님께 보내기를 눌러 주세요."),
        );
    }, 450);
    return () => {
      clearTimeout(timer);
      if (guard.current === flush) guard.current = null;
    };
  }, [draft, dirty, teacher, key, vault, guard]);
  function patch(v: any) {
    write({ ...draft, ...v });
    mark(true);
    say("");
  }
  async function open(j?: any) {
    if (dirty && !(await askFirst("작성 중인 글을 지우고 다른 글을 열까요?")))
      return;
    write(j ? { ...j } : fresh());
    mark(false);
    void dropLocal(key).catch(() => {});
    say("");
    window.scrollTo(0, 0);
  }
  const days = new Set(entries.map((x) => x.j.date)).size;
  return (
    <div className="stack next6">
      <div className="banner">
        <div>
          <small>
            글을 쓴 날 {days}일 · {entries.length}편
          </small>
          <h2>매일 글쓰기</h2>
        </div>
        {!teacher && (
          <button onClick={() => go("publisher")}>나의 출판사</button>
        )}
      </div>
      {!teacher && ready && (
        <section className="panel stack">
          <div className="grid6">
            <Choice
              label="글의 종류"
              value={draft.genre}
              items={genres}
              set={(genre) => patch({ genre })}
            />
            <label>
              쓴 날
              <input
                type="date"
                value={draft.date}
                onChange={(e) => patch({ date: e.target.value })}
              />
            </label>
          </div>
          <strong>{seeds[genres.indexOf(draft.genre)]}</strong>
          <label>
            오늘의 제목
            <input
              maxLength={90}
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label>
            오늘의 글
            <textarea
              maxLength={5000}
              rows={9}
              value={draft.body}
              onChange={(e) => patch({ body: e.target.value })}
            />
          </label>
          <small>
            {draft.body.length} / 5000자 · 보낸 글은 나와 선생님만 볼 수 있어요.
            친구에게는 공개되지 않아요.
          </small>
          <div className="row">
            <button
              className="primary"
              disabled={
                pending ||
                !dirty ||
                !draft.title.trim() ||
                !draft.body.trim() ||
                !draft.date
              }
              onClick={async () => {
                wait(true);
                try {
                  if (await send("journal", draft)) {
                    await openAfterSave();
                  }
                } finally {
                  wait(false);
                }
              }}
            >
              {draft.key ? "수정본 보내기" : "선생님께 보내기"}
            </button>
            <button onClick={() => open()}>새 글 쓰기</button>
            <span role="status">{msg}</span>
          </div>
        </section>
      )}
      <div className="panel stack">
        <h3>{teacher ? "학생 글 모아 보기" : "날짜별 내 글"}</h3>
        <div className="row">
          {teacher && (
            <label>
              작가 선택
              <select value={filter} onChange={(e) => select(e.target.value)}>
                <option value="">전체</option>
                {r.roster.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {r.journals?.[s.id]?.length || 0}편
                  </option>
                ))}
              </select>
            </label>
          )}
          <Choice
            label="종류별 모아 보기"
            items={["전체", ...genres]}
            value={genre || "전체"}
            set={(v) => category(v === "전체" ? "" : v)}
          />
        </div>
        {!entries.length && <p>글을 보내면 이곳에 날짜별로 모여요.</p>}
        {entries
          .filter(
            ({ s, j }) =>
              (!filter || s.id === filter) && (!genre || genre === j.genre),
          )
          .map(({ j, s }) => (
            <DailyRow
              key={j.key + "." + j.revision + "." + j.reply}
              {...{ j, s, r, teacher, send, open }}
            />
          ))}
      </div>
    </div>
  );
  async function openAfterSave() {
    mark(false);
    write(fresh());
    say("선생님께 보냈어요.");
    await dropLocal(key).catch(() => {});
  }
}
export function Publisher({ r, id, send, go }: any) {
  const pool = [
    ...(r.journals?.[id] || []),
    ...r.contests
      .filter((c) => !c.stored)
      .flatMap((c) =>
        c.works
          .filter((w) => w.author === id && w.submitted)
          .map((w) => ({ ...w, key: w.id, body: w.revision || w.body })),
      ),
  ].filter((j) => j.body?.trim());
  const [v, edit] = state<any>(
      r.books?.[id] || {
        title: "내가 쓴 이야기",
        subtitle: "나의 첫 작품집",
        order: [],
        theme: 0,
      },
    ),
    [page, read] = state(0),
    [msg, say] = state("");
  const books = v.order
      .map((k) => pool.find((x) => x.key === k))
      .filter(Boolean),
    themes = ["밤하늘", "들판", "노을", "포도", "바다"];
  const sheets = [
    [v.title, v.subtitle],
    ["차례", ...books.map((x, i) => i + 1 + ". " + x.title)],
    ...books.map((x) => [x.title, x.body]),
  ];
  function change(p: any) {
    edit({ ...v, ...p });
    say("저장 전");
    read(0);
  }
  function move(i: number, d: number) {
    const order = books.map((x) => x.key);
    order.splice(i + d, 0, ...order.splice(i, 1));
    change({ order });
  }
  return (
    <div className="stack next6">
      <div className="between">
        <h2>나의 출판사</h2>
        <button onClick={() => go("daily")}>매일 글쓰기</button>
      </div>
      <div className="split6">
        <section className="panel stack">
          <label>
            책 제목
            <input
              maxLength={80}
              value={v.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            표지 문구
            <input
              maxLength={180}
              value={v.subtitle}
              onChange={(e) => change({ subtitle: e.target.value })}
            />
          </label>
          <Choice
            label="표지 색"
            value={themes[v.theme]}
            items={themes}
            set={(x) => change({ theme: themes.indexOf(x) })}
          />
          <strong>책에 담을 글 · {books.length}편</strong>
          <small>제출한 글의 최신 원고를 모아 나만 보는 책을 만들어요.</small>
          {!pool.length && "먼저 글을 써서 보내 주세요."}
          {pool.map((x) => (
            <label key={x.key}>
              <input
                type="checkbox"
                checked={v.order.includes(x.key)}
                onChange={(e) =>
                  change({
                    order: e.target.checked
                      ? [...v.order, x.key]
                      : v.order.filter((k) => k !== x.key),
                  })
                }
              />{" "}
              {x.title}
            </label>
          ))}
          {books.map((x, i) => (
            <div className="row" key={x.key}>
              {i + 1}. {x.title}
              <button disabled={!i} onClick={() => move(i, -1)}>
                위로
              </button>
              <button
                disabled={i === books.length - 1}
                onClick={() => move(i, 1)}
              >
                아래로
              </button>
            </div>
          ))}
          <div className="row">
            <button
              className="primary"
              disabled={!books.length || !v.title.trim()}
              onClick={async () => {
                if (
                  await send("shelf", {
                    shelf: { ...v, order: books.map((x) => x.key) },
                  })
                )
                  say("책을 저장했어요.");
              }}
            >
              내 책 저장
            </button>
            <button
              disabled={!books.length}
              onClick={() =>
                printPages(v.title, sheets, "book", "A5", themes[v.theme])
              }
            >
              전자책 인쇄 · PDF
            </button>
            <span role="status">{msg}</span>
          </div>
        </section>
        <section className="stack">
          <article
            className={"panel book6 " + (page ? "" : "cover6")}
            style={
              {
                "--ink6": [
                  "#19355c",
                  "#126654",
                  "#a04232",
                  "#654386",
                  "#125572",
                ][v.theme],
              } as any
            }
          >
            <small>
              {page ? "제 " + page + "쪽" : "엽쌤스쿨 · 작은 작가 문고"}
            </small>
            <h2>{sheets[page]?.[0]}</h2>
            {sheets[page]?.slice(1).map((x, i) => (
              <p key={i} className="text6">
                {x}
              </p>
            ))}
          </article>
          <div className="row">
            <button disabled={!page} onClick={() => read(page - 1)}>
              이전 쪽
            </button>
            {page + 1} / {sheets.length}
            <button
              disabled={page >= sheets.length - 1}
              onClick={() => read(page + 1)}
            >
              다음 쪽
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
export function Analytics({ rows, s, r, id }: any) {
  const [additional, load] = state<any[]>([]),
    [msg, say] = state("");
  const journals = r.journals?.[s.id] || [];
  if (!rows.length && !journals.length) return null;
  return (
    <details
      className="next6 panel"
      onToggle={async (e) => {
        if (!e.currentTarget.open || id !== "teacher" || !journals.length)
          return;
        say("매일 쓴 글 불러오는 중…");
        try {
          load(
            await getEntries(
              r.code,
              s.id,
              journals.map((x) => x.key),
            ),
          );
          say("");
        } catch (e: any) {
          say(e.message);
        }
      }}
    >
      <summary>표현 탐구 · 성장 보고서</summary>
      {msg || (
        <Report
          {...{
            rows,
            s,
            r,
            journals: id === "teacher" ? additional : journals,
          }}
        />
      )}
    </details>
  );
}
function Report({ rows, s, r, journals }: any) {
  const [chosen, choose] = state(""),
    [focus, set] = state(""),
    [memo, note] = state("");
  const pool = [
    ...rows.map(({ w, t }) => ({
      ...w,
      key: w.id,
      date: t.name,
      body: w.revision || w.body,
    })),
    ...journals,
  ].filter((w) => w.body);
  const list = pool.filter((w) => !chosen || w.key === chosen),
    v = vocabulary(list.map((w) => w.body).join("\n")),
    example = pool.find((w) => w.key === focus) || list[0];
  if (!pool.length) return null;
  const summary = [
    list.length +
      "편 · 전체 " +
      v.total +
      "어절 · 서로 다른 형태 " +
      v.types +
      "개",
    "이음말 " + v.connections + "회 · 감각 표현 " + v.sensory + "회",
    "문장 길이 (짧음 / 보통 / 긺) " + v.size.join(" / "),
    "자주 쓴 표현 · " +
      v.words
        .slice(0, 10)
        .map(([w, n]) => w + "(" + n + ")")
        .join(" "),
    "반복한 두 어절 · " +
      (v.pairs
        .slice(0, 5)
        .map(([w]) => w)
        .join(", ") || "없음"),
  ];
  const page = [
    s.name + " 작가의 성장 기록",
    ...summary,
    "다음 목표 · " + (s.goalText || "새로운 표현을 한 가지 사용해 보기"),
    memo,
    "대표작 · " + example?.title,
    example?.body || "",
    example?.reply || example?.feedback || "",
    example?.secondNote?.text || "",
  ];
  return (
    <div className="stack">
      <label>
        분석할 글
        <select
          value={chosen}
          onChange={(e) => {
            choose(e.target.value);
            set("");
          }}
        >
          <option value="">전체 작품과 매일 쓴 글</option>
          {pool.map((w) => (
            <option key={w.key} value={w.key}>
              {w.title}
            </option>
          ))}
        </select>
      </label>
      <b>{summary[0]}</b>
      <small>
        띄어쓰기와 기호로 나눈 어절 기준이에요. 조사와 어미가 다르면 따로 세며,
        감각 표현은 예시 낱말로 찾은 추정치예요.
      </small>
      <div className="cloud6">
        {v.words.map(([w, n]) => (
          <span
            key={w}
            style={{ fontSize: 14 + Math.round((15 * n) / v.words[0][1]) }}
          >
            {w} <small>×{n}</small>
          </span>
        ))}
      </div>
      <p>{summary[4]}</p>
      {["5어절 이하", "6~12어절", "13어절 이상"].map((x, i) => (
        <div className="row" key={x}>
          {x}
          <progress max={Math.max(1, ...v.size)} value={v.size[i]} />
          {v.size[i]}문장
        </div>
      ))}
      <b>{summary[1]}</b>
      <label>
        대표작
        <select value={example?.key} onChange={(e) => set(e.target.value)}>
          {pool.map((w) => (
            <option key={w.key} value={w.key}>
              {w.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        상담 기록과 다음 도전 (출력용)
        <textarea value={memo} onChange={(e) => note(e.target.value)} />
      </label>
      <button
        onClick={() =>
          printPages("나의 성장 보고서", [
            page,
            [
              "글쓰기 발자취",
              ...list.map((w) => {
                const u = vocabulary(w.body);
                return (
                  w.date +
                  " · " +
                  w.title +
                  " · " +
                  w.body.length +
                  "자 · 서로 다른 어절 " +
                  u.types +
                  "개" +
                  (w.secondNote ? "\n재첨삭 · " + w.secondNote.text : "")
                );
              }),
            ],
          ])
        }
      >
        성장 보고서 인쇄 · PDF
      </button>
    </div>
  );
}
export function Again({ w, send, r, c }: any) {
  const [note, write] = state(w.secondNote?.text || ""),
    [msg, say] = state("");
  if (!revised(w)) return null;
  const before = vocabulary(w.body),
    after = vocabulary(w.revision);
  return (
    <details className="next6">
      <summary>
        고쳐 쓴 글 다시 첨삭 · {w.secondNote ? "전달 완료" : "답변 대기"}
      </summary>
      <p>
        {w.body.length}자 → {w.revision.length}자 · 서로 다른 어절{" "}
        {before.types} → {after.types}개
      </p>
      <div className="split6">
        <div>
          <b>초고</b>
          <p className="text6">{w.body}</p>
        </div>
        <div>
          <b>수정본</b>
          <p className="text6">{w.revision}</p>
        </div>
      </div>
      <TeacherCoach {...{ r, c, w, apply: write }} revision />
      <label>
        수정본에 보내는 글
        <textarea
          maxLength={900}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button
        disabled={!note.trim()}
        onClick={async () => {
          if (
            await send("secondNote", {
              work: w.id,
              current: w.revision,
              text: note,
            })
          )
            say("전달했습니다.");
        }}
      >
        재첨삭 보내기
      </button>
      {msg}
    </details>
  );
}
export function CoverArt({ r, w }: any) {
  const img = w.art?.[0],
    [photo, show] = state("");
  const ref = useRef<HTMLSpanElement>(null);
  effect(() => {
    if (!img || !ref.current) return;
    const io = new IntersectionObserver((items) => {
      if (items[0].isIntersecting) {
        io.disconnect();
        call6("photo", { code: r.code, picture: img })
          .then((d) => show(d.photo))
          .catch(() => {});
      }
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [img, r.code]);
  return (
    <span ref={ref}>
      {w.featured && "★ 선생님 추천 "}
      {photo && <img className="thumb6" src={photo} alt="작품 삽화" />}
      {w.comments?.length ? " 감상 " + w.comments.length + "개" : ""}
    </span>
  );
}
export function Wall({ w, id, act }: any) {
  const teacher = id === "teacher",
    mine = w.comments?.find((x) => x.mine),
    [text, edit] = state(mine?.text || "");
  return (
    <div className="next6 stack">
      <h3>함께 읽고 남긴 마음</h3>
      {teacher ? (
        <button onClick={() => act("spotlight")}>
          {w.featured ? "선생님 추천 해제" : "선생님 추천 작품으로"}
        </button>
      ) : (
        !w.mine && (
          <>
            <label>
              작가에게 남길 감상 · 선생님 확인 후 학급에 공개
              <textarea
                maxLength={240}
                value={text}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <div className="row">
              <button
                disabled={!text.trim()}
                onClick={() => act("bookComment", { text })}
              >
                감상 보내기
              </button>
              {mine && (
                <button
                  onClick={() => {
                    edit("");
                    act("bookComment", { text: "" });
                  }}
                >
                  감상 지우기
                </button>
              )}
            </div>
          </>
        )
      )}
      {w.comments?.map((x) => (
        <div className="hint" key={x.id}>
          <small>
            {x.mine ? "내 감상" : "익명 독자"} ·{" "}
            {x.approved ? "학급 공개" : "확인 대기"}
          </small>
          <p>{x.text}</p>
          {teacher && (
            <div className="row">
              <button
                onClick={() =>
                  act("moderateComment", {
                    comment: x.id,
                    publish: !x.approved,
                  })
                }
              >
                {x.approved ? "감추기" : "감상 승인"}
              </button>
              <button
                onClick={() =>
                  act("moderateComment", { comment: x.id, remove: true })
                }
              >
                삭제
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
function Advice({ m, w, run, own, c, send }: any) {
  const [text, write] = state(w.advice?.text || ""),
    [score, mark] = state(w.advice?.score ?? ""),
    [msg, set] = state("");
  return (
    <details>
      <summary>
        작품 {w.number} · {w.title} {w.advice ? "· 의견 있음" : ""}
      </summary>
      <p className="text6">
        {(own ? c.works.find((v) => v.id === w.id)?.body : w.body) ||
          "글자 원고가 없습니다."}
      </p>
      {w.revision && <p className="text6">수정본 · {w.revision}</p>}
      {!own && m.role === "외부 심사위원" && (
        <label>
          제안 점수 (100점 만점)
          <input
            type="number"
            min={0}
            max={100}
            value={score}
            onChange={(e) => mark(e.target.value)}
          />
        </label>
      )}
      {own && w.advice?.score != null && <p>제안 점수 {w.advice.score}점</p>}
      {(!own || w.advice) && (
        <label>
          {own ? "받은 의견 검토" : "담당 교사에게 보낼 의견"}
          <textarea
            maxLength={800}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        </label>
      )}
      {!own ? (
        <button
          disabled={
            !text.trim() || (m.role === "외부 심사위원" && score === "")
          }
          onClick={() =>
            run("teamNote", {
              member: m.id,
              work: w.id,
              text,
              score: Number(score),
              version: w.version,
            })
          }
        >
          의견 저장
        </button>
      ) : (
        c.stage === 6 &&
        w.advice && (
          <button
            onClick={async () => {
              if (
                (await askFirst(
                  "검토한 의견으로 마지막 피드백을 교체하고 학생에게 전달할까요?",
                )) &&
                (await send("feedback", { work: w.id, text }))
              )
                set("학생에게 전달했습니다.");
            }}
          >
            검토한 의견 전달
          </button>
        )
      )}
      {msg}
    </details>
  );
}
export function TeamPanel({ r, c, send }: any) {
  const [code, room] = state(r?.code || ""),
    [token, enter] = state(""),
    [members, list] = state<any[]>([]),
    [role, choose] = state("협력교사"),
    [name, label] = state(""),
    [works, pick] = state<string[]>([]),
    [msg, say] = state(""),
    [busy, wait] = state(false),
    [invite, created] = state("");
  const own = !!c;
  async function run(action: string, b = {}) {
    wait(true);
    try {
      const d = await call6(action, {
        code,
        cid: c?.id,
        token,
        actor: "teacher",
        ...b,
      });
      list(d.members);
      if (d.token) created(code + " / " + d.token);
      else if (action === "teamRevoke") created("");
      if (action === "teamJoin") enter("");
      say(
        action === "teamNote"
          ? "의견을 저장했습니다."
          : action === "teamRevoke"
            ? "접근 권한을 회수했습니다."
            : "",
      );
    } catch (e: any) {
      say(e.message);
      if (!own) list([]);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="next6 panel"
      onToggle={(e) => {
        if (e.currentTarget.open && own) void run("teamRead");
      }}
    >
      <summary>
        {own ? "협력교사 · 외부 심사 초대" : "초대받은 수업 참여"}
      </summary>
      <div className="stack">
        <small>
          초대받은 계정은 7일간 심사 준비 이후의 승인된 글자 원고와 평가 기준을
          봅니다. 명단과 사진은 공유되지 않아요. 제안 점수는 담당 교사만
          참고합니다.
        </small>
        {own ? (
          <>
            <Choice
              label="역할"
              value={role}
              set={choose}
              items={["협력교사", "외부 심사위원"]}
            />
            <label>
              초대 별칭
              <input
                value={name}
                maxLength={30}
                onChange={(e) => label(e.target.value)}
              />
            </label>
            <details>
              <summary>
                담당 작품 · {works.length || "모두 (이후 승인 포함)"}
              </summary>
              {c.works
                .filter((w) => w.approved && w.submitted)
                .map((w) => (
                  <label key={w.id}>
                    <input
                      type="checkbox"
                      checked={works.includes(w.id)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...works, w.id]
                            : works.filter((x) => x !== w.id),
                        )
                      }
                    />{" "}
                    {w.title}
                  </label>
                ))}
            </details>
            <button
              disabled={busy || !name.trim()}
              onClick={() => run("teamInvite", { name, role, works })}
            >
              일회용 초대 번호 만들기
            </button>
            {invite && (
              <div className="hint text6">
                교사 로그인 → 내 학급 → 초대받은 수업 참여
                <br />
                학급 코드 / 초대 번호
                <br />
                {invite}
              </div>
            )}
          </>
        ) : (
          <>
            <label>
              담당 교사의 학급 코드
              <input
                maxLength={6}
                value={code}
                onChange={(e) => {
                  room(e.target.value.toUpperCase());
                  list([]);
                }}
              />
            </label>
            <label>
              처음 한 번만 초대 번호 입력
              <input
                value={token}
                type="password"
                autoComplete="off"
                onChange={(e) => enter(e.target.value.trim())}
              />
            </label>
            {!!token && (
              <button disabled={busy} onClick={() => run("teamJoin")}>
                초대 수락
              </button>
            )}
          </>
        )}
        <button disabled={busy || !code} onClick={() => run("teamRead")}>
          {own ? "의견 새로고침" : "참여 중인 수업 열기"}
        </button>
        <span role="status">{msg}</span>
        {members.map((m) => (
          <section key={m.id} className="stack">
            <b>
              {m.title} · {m.name} · {m.role} ·{" "}
              {m.active ? "참여 중" : "초대 중"}
            </b>
            <small>
              {new Date(m.until).toLocaleString("ko")}까지 ·{" "}
              {m.assigned || "전체"} 작품
            </small>
            {own ? (
              <button
                disabled={busy}
                onClick={async () => {
                  if (
                    await askFirst("접근 권한을 회수하고 받은 의견을 지울까요?")
                  )
                    void run("teamRevoke", { member: m.id });
                }}
              >
                초대 · 권한 회수
              </button>
            ) : (
              <small>
                {m.rubric.map((x) => x.label + " " + x.max + "점").join(" · ")}
              </small>
            )}
            {m.works.map((w) => (
              <Advice
                key={w.id + w.version + (w.advice?.at || "")}
                {...{ w, m, run, own, c, send }}
              />
            ))}
          </section>
        ))}
      </div>
    </details>
  );
}
import { mentor } from "../lib/mentor";
export function TeacherCoach({ r, c, w, apply, revision }: any) {
  const [tone, set] = state("따뜻하게"),
    [text, edit] = state(""),
    [done, say] = state(""),
    [grade, change] = state(r.grade);
  const source = revision ? w.revision : w.body;
  if (!source?.trim()) return null;
  return (
    <details className="next6">
      <summary>AI 첨삭 초안 · 교사 검토용</summary>
      <div className="stack">
        <small>
          기기에서 예시 문장과 비슷한 표현을 찾아 질문을 제안합니다. 학생 글은
          AI 서비스에 보내지 않습니다.
        </small>
        <div className="grid6">
          <Choice
            label="말투"
            value={tone}
            items={["따뜻하게", "간결하게", "질문 중심"]}
            set={set}
          />
          <Choice
            label="읽기 수준 (학년)"
            value={grade}
            items={["1", "2", "3", "4", "5", "6"]}
            set={change}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            edit(
              mentor(
                c,
                source,
                grade,
                revision ? 5 : 3,
                tone,
                revision ? w.body : "",
              ).draft,
            );
            say("");
          }}
        >
          첨삭 초안 만들기
        </button>
        {text !== "" && (
          <>
            <label>
              초안 확인과 수정
              <textarea
                maxLength={500}
                value={text}
                rows={5}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => {
                apply(text);
                say("작성 칸에 넣었어요. 검토 후 직접 보내 주세요.");
              }}
            >
              검토한 초안 넣기
            </button>
          </>
        )}
        {done}
      </div>
    </details>
  );
}
export function StudentCoach({ c, r, v }: any) {
  const [n, level] = state(1),
    [tip, show] = state<any>(null);
  return (
    <details className="next6">
      <summary>생각을 여는 질문 · {c.guide.coach}단계까지</summary>
      <div className="row">
        {["시작", "구체화", "짜임", "독자", "퇴고"]
          .slice(0, c.guide.coach)
          .map((x, i) => (
            <button
              type="button"
              key={x}
              aria-pressed={n === i + 1}
              onClick={() => {
                level(i + 1);
                show(mentor(c, v.body, r.grade, i + 1));
              }}
            >
              {i + 1} · {x}
            </button>
          ))}
      </div>
      {tip && (
        <p className="hint">
          {tip.quote && (
            <>
              “{tip.quote}”<br />
            </>
          )}
          {tip.question}
        </p>
      )}
    </details>
  );
}
export function Reader({ r, w, apply }: any) {
  const [data, set] = state<any[]>([]),
    [info, msg] = state(""),
    [busy, wait] = state(false);
  const images = [
    w.picture,
    ...(w.photos || []),
    ...(w.paperPhotos || []),
  ].filter(Boolean);
  if (!images.length) return null;
  const body = data
    .map((page) => page.lines.map((line) => line.text).join("\n"))
    .join("\n\n");
  async function read() {
    wait(true);
    set([]);
    try {
      const { recognize } = await import("./recognize");
      for (const [i, picture] of images.entries()) {
        const url = (await call6("photo", { code: r.code, picture })).photo;
        const lines = await recognize(url, (s) => msg(i + 1 + "쪽 · " + s));
        set((prev) => [...prev, { url, lines }]);
      }
      msg("원본과 대조하고 잘못 읽은 글자를 직접 고쳐 주세요.");
    } catch (e: any) {
      msg(
        "사진을 확인한 뒤 다시 시도해 주세요. " +
          String(e.message).slice(0, 80),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="next6">
      <summary>사진에서 한글 읽기 · {images.length}장</summary>
      <div className="stack">
        <small>
          이 기기에서 인식해요. 손글씨와 기울어진 사진은 잘못 읽을 수 있어요. 첫
          사용 시 약 30MB를 내려받습니다.
        </small>
        <button
          disabled={busy}
          type="button"
          onClick={async () => {
            if (
              !data.length ||
              (await askFirst("고친 인식 결과를 지우고 다시 읽을까요?"))
            )
              void read();
          }}
        >
          사진 글자 인식
        </button>
        <span role="status">{info}</span>
        {data.map((page, i) => (
          <section key={i} className="split6">
            <div>
              <b>{i + 1}쪽 원본</b>
              <img src={page.url} alt={i + 1 + "쪽 원본"} />
            </div>
            <div className="stack">
              {page.lines.map((line, j) => (
                <label className={line.confidence < 0.9 ? "tip6" : ""} key={j}>
                  {j + 1}줄 {line.confidence < 0.9 ? "· 다시 확인" : ""}
                  <textarea
                    rows={2}
                    aria-label={i + 1 + "쪽 " + (j + 1) + "줄"}
                    value={line.text}
                    onChange={(e) => {
                      const copy = structuredClone(data);
                      copy[i].lines[j].text = e.target.value;
                      set(copy);
                    }}
                  />
                </label>
              ))}
            </div>
          </section>
        ))}
        {!busy && !!data.length && (
          <div className="row">
            {apply && (
              <button
                type="button"
                disabled={!body.trim() || body.length > 18000}
                onClick={async () => {
                  if (
                    await askFirst(
                      "확인한 글자로 현재 원고를 바꿀까요? 원본 사진은 유지합니다.",
                    )
                  ) {
                    apply(body);
                    msg("원고에 넣었어요.");
                  }
                }}
              >
                확인한 글로 원고 바꾸기
              </button>
            )}
            <button
              disabled={!body.trim()}
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(body);
                  msg("인식한 글을 복사했습니다.");
                } catch {
                  msg("복사를 허용해 주세요.");
                }
              }}
            >
              확인한 글 복사
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
