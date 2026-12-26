"use client";
import { LessonTools } from "./classroom";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  BookOpen,
  Feather,
  Settings,
  GraduationCap,
  Clock3,
  Home,
  PenLine,
  Library,
  Ellipsis,
  NotebookPen,
  ClipboardCheck,
  CalendarDays,
  Trophy,
  Hand,
  BookMarked,
  ChevronRight,
  MessagesSquare,
  Undo2,
} from "lucide-react";
import {
  type Options,
  type Contest,
  judging,
  stages,
  friendly,
  units,
  writingOpen,
} from "../lib/model";
import { ordered, recommend, closing, completed } from "../lib/round4";
import { durations, timedLesson } from "../lib/lessons";
import { preset, prompts, titles } from "../lib/catalog";
import { askFirst } from "./dialogs";
export function useSetting<T>(name: string, base: T) {
  const [value, set] = useState(base);
  useEffect(() => {
    try {
      const v = localStorage.getItem("studio5." + name);
      if (v !== null) set(JSON.parse(v));
    } catch {}
  }, [name]);
  function select(v: T) {
    set(v);
    try {
      localStorage.setItem("studio5." + name, JSON.stringify(v));
    } catch {}
  }
  return [value, select] as const;
}
export function ReadingSettings() {
  const [contrast, setContrast] = useSetting("contrast", false),
    [large, setLarge] = useSetting("large", false),
    [still, setStill] = useSetting("still", false);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("contrast5", !!contrast);
    root.classList.toggle("large5", !!large);
    root.classList.toggle("still5", !!still);
  }, [contrast, large, still]);
  return (
    <details className="access5">
      <summary>
        <Settings size={17} /> 화면 설정
      </summary>
      <div className="stack">
        {[
          ["글자 크게", large, setLarge],
          ["높은 대비", contrast, setContrast],
          ["움직임 줄이기", still, setStill],
        ].map(([name, on, change]: any) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={on}
              onChange={(e) => change(e.target.checked)}
            />
            {name}
          </label>
        ))}
      </div>
    </details>
  );
}
export function QuickStart({
  r,
  o,
  put,
  advanced,
  openSeries,
  launch,
  selectPrevious,
  saveKey,
  step,
  setStep,
}: any) {
  const [custom, edit] = useState(""),
    [find, search] = useState(""),
    [pending, wait] = useState(false),
    [warn, notice] = useState(""),
    [peek, show] = useState(false);
  const [saved, remember] = useState(false);
  const count = r.roster.filter((s) => !s.absent).length;
  const pace = recommend(o, r);
  const update = (fields: Partial<Options>) => {
    notice("");
    put({ ...o, ...fields });
  };
  const advance = (i: number) => {
    notice("");
    setStep(i);
    window.scrollTo(0, 0);
  };
  function issue() {
    if (o.prompts.length > 100)
      return "글감은 최대 100개까지 고를 수 있습니다.";
    if (!o.name.trim()) return "수업 이름을 정해 주세요.";
    if (!o.prompts.some((x) => x.trim()))
      return "글감을 한 개 이상 골라 주세요.";
    if (o.limit && o.limit * o.prompts.length < count)
      return "글감 정원이 부족합니다. 글감을 더 선택하거나 상세 설정에서 정원을 조절하세요.";
    if (count < 2 && o.judging !== judging[4])
      return "친구 심사는 두 명부터 가능합니다. 상세 설정에서 교사 단독 심사를 선택해 주세요.";
    return "";
  }
  function selectMode(purpose: string) {
    const single = purpose === "감상 나눔";
    update({
      purpose,
      format: single ? "감상 중심" : "직접 설정",
      method: "비율 합산",
      judging: judging[2],
      weight: single ? 0 : 70,
      reflectionRequired: purpose === "성장",
      self: false,
      approveNotes: true,
      count: Math.max(1, pace.count),
      requiredAnswers: [],
    });
  }
  function configure(minutes: number, kind = o.kind) {
    const t = timedLesson(r.grade, minutes, kind),
      base = preset(kind);
    const keep =
      kind === o.kind
        ? {
            prompts: o.prompts,
            name: o.name,
            rule: o.rule,
            ...(o.guide
              ? {
                  rubric: o.rubric,
                  words: o.words,
                  sentences: o.sentences,
                  policy: o.policy,
                }
              : {}),
          }
        : {
            prompts: base.prompts.slice(0, 3),
            name: o.name === titles[o.kind] ? base.name : o.name,
          };
    const number = Math.max(1, recommend({ ...base, ...t }, r).count);
    update({
      ...base,
      ...t,
      ...keep,
      term: o.term,
      purpose: o.purpose || "대회",
      limit: 0,
      reflectionRequired: o.reflectionRequired,
      format: friendly(o) ? "감상 중심" : "직접 설정",
      weight: friendly(o) ? 0 : 70,
      count: number,
      approveNotes: true,
    });
  }
  async function open(now: boolean) {
    if (pending) return;
    if (issue()) {
      notice(issue());
      return;
    }
    wait(true);
    try {
      if (
        now &&
        !(await askFirst(
          o.name + " 수업을 시작하고 학생들에게 오늘의 수업으로 안내할까요?",
        ))
      )
        return;
      const ok = await launch(now);
      if (!ok) notice("수업 조건과 연결 상태를 확인하고 다시 시도해 주세요.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    try {
      remember(!!sessionStorage.getItem(saveKey));
    } catch {}
  }, [saveKey, o]);
  const lesson = durations.find((v) => v[0] === o.planMinutes),
    tasks =
      o.judging === judging[4]
        ? 0
        : Math.max(
            0,
            Math.min(count - 1, o.judging === judging[2] ? o.count : count - 1),
          ) + (o.self ? 1 : 0);
  const add = (x: string) => {
    if (x.trim() && !o.prompts.includes(x.trim()))
      update({ prompts: [...o.prompts, x.trim()] });
    edit("");
  };
  const steps = ["수업 선택", "수업 시간", "글감", "심사", "최종 확인"];
  const goal = o.purpose || "대회";
  return (
    <div className="quick5">
      <div className="between">
        <h1>수업 만들기</h1>
        <div className="row">
          <button onClick={advanced}>
            <Settings size={17} />
            상세 설정
          </button>
          <button onClick={openSeries}>
            <CalendarDays size={17} />
            8차시 프로그램
          </button>
        </div>
      </div>
      <div className="stepper5">
        {steps.map((s, i) => (
          <button
            key={s}
            aria-current={step === i ? "step" : undefined}
            onClick={() => advance(i)}
          >
            <span>{step > i ? <Check size={16} /> : i + 1}</span>
            {s}
          </button>
        ))}
      </div>
      <LessonTools {...{ r, o, put }} />
      <div className="wizard5">
        <section className="panel stack">
          {step === 0 && (
            <>
              <h2>어떤 수업을 열까요?</h2>
              <div className="choices5">
                {[
                  [Trophy, "대회", "친구와 선생님이 심사하고 시상해요."],
                  [
                    MessagesSquare,
                    "감상 나눔",
                    "점수 없이 서로의 글을 읽고 의견을 나눠요.",
                  ],
                  [Feather, "성장", "첨삭을 반영하고 글을 고쳐 써요."],
                  [
                    BookMarked,
                    "8차시 프로그램",
                    "학년군별 수업을 한 번에 개설해요.",
                  ],
                ].map(([Icon, target, note]: any) => (
                  <button
                    key={target}
                    aria-pressed={target === goal}
                    onClick={() =>
                      target === "8차시 프로그램"
                        ? openSeries()
                        : selectMode(target)
                    }
                  >
                    <Icon size={24} />
                    <b>{target}</b>
                    <small>{note}</small>
                  </button>
                ))}
              </div>
              <label>
                수업 이름
                <input
                  maxLength={120}
                  value={o.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              {!!r.contests.length && (
                <button onClick={selectPrevious}>
                  <Undo2 size={17} />
                  지난 수업 설정 사용 · {r.contests[0].name}
                </button>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <h2>수업 시간을 정해 주세요</h2>
              <p>
                {r.grade}학년 {count}명에 맞게 분량과 읽을 작품 수를 추천합니다.
              </p>
              <div className="choices5">
                {durations.map(([n, w, p, g]) => (
                  <button
                    key={n}
                    aria-pressed={o.planMinutes === n}
                    onClick={() => configure(n)}
                  >
                    <Clock3 />
                    <b>{n}분</b>
                    <small>
                      쓰기 {w}분 · 읽기 {p}분 · 정리 {g}분
                    </small>
                  </button>
                ))}
              </div>
              <button onClick={advanced}>시간과 마감 직접 설정</button>
            </>
          )}
          {step === 2 && (
            <>
              <h2>어떤 글을 쓸까요?</h2>
              <label>
                갈래와 활동
                <select
                  value={o.kind}
                  onChange={(e) =>
                    configure(o.planMinutes || 40, +e.target.value)
                  }
                >
                  {titles.map((t, i) => (
                    <option key={t} value={i}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <b>선택한 글감 {o.prompts.length}개</b>
              <div className="row">
                {o.prompts.map((x) => (
                  <button
                    className="soft"
                    aria-label={x + " 제외"}
                    key={x}
                    onClick={() =>
                      update({ prompts: o.prompts.filter((y) => x !== y) })
                    }
                  >
                    {x} ×
                  </button>
                ))}
              </div>
              <div className="row">
                <input
                  className="grow"
                  placeholder="글감 직접 입력"
                  maxLength={180}
                  value={custom}
                  onChange={(e) => edit(e.target.value)}
                  onKeyDown={(e) => {
                    if (!e.nativeEvent.isComposing && e.key === "Enter")
                      add(custom);
                  }}
                />
                <button onClick={() => add(custom)} disabled={!custom.trim()}>
                  추가
                </button>
              </div>
              <label>
                추천 글감과 즐겨찾기
                <input
                  type="search"
                  value={find}
                  placeholder="500개 글감에서 검색"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              {[
                ...new Set([
                  ...r.favorites,
                  ...preset(o.kind).prompts,
                  ...prompts.map((p) => p.text),
                ]),
              ]
                .filter(
                  (x) => !o.prompts.includes(x) && x.includes(find.trim()),
                )
                .slice(0, 6)
                .map((x) => (
                  <button key={x} onClick={() => add(x)}>
                    ＋ {r.favorites.includes(x) ? "★ " : ""}
                    {x}
                  </button>
                ))}
            </>
          )}
          {step === 3 && (
            <>
              <h2>서로의 글을 어떻게 읽을까요?</h2>
              <div className="hint">
                추천 · 한 명당 {pace.count}편, 편당 약 {pace.pace}초
              </div>
              <label>
                한 명이 읽을 작품 수
                <select
                  value={tasks}
                  onChange={(e) =>
                    update({
                      count: +e.target.value,
                      self: false,
                      judging: judging[2],
                    })
                  }
                >
                  {Array.from({ length: Math.max(1, count - 1) }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}편
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={o.approveNotes}
                  onChange={(e) => update({ approveNotes: e.target.checked })}
                />
                선생님이 승인한 한 줄 평만 공개
              </label>
              {!friendly(o) && (
                <label>
                  친구 심사 {o.weight}% · 교사 심사 {100 - o.weight}%
                  <input
                    type="range"
                    min={10}
                    max={90}
                    step={10}
                    value={o.weight}
                    onChange={(e) => update({ weight: +e.target.value })}
                  />
                </label>
              )}
              {tasks * pace.pace > pace.reading * 60 && (
                <p role="alert">
                  예상 심사 시간이 배정한 시간을 넘습니다. 편수를 줄이거나
                  시간을 늘려 주세요.
                </p>
              )}
              <button onClick={advanced}>심사 기준 세부 조정</button>
            </>
          )}
          {step === 4 && (
            <>
              <h2>학생 화면 미리보기</h2>
              <section className="paper stack">
                <b>{o.name}</b>
                <p>{o.rule}</p>
                {o.prompts.map((p) => (
                  <div key={p}>{p}</div>
                ))}
                <small>
                  {o.words}자 · {o.sentences}문장 목표
                </small>
              </section>
              <p>
                {o.approveNotes
                  ? "교사의 승인 후 심사평을 공개합니다."
                  : "심사평 공개 설정을 확인해 주세요."}
              </p>
              <button disabled={pending} onClick={() => open(false)}>
                대회 개최 · 준비 상태로 저장
              </button>
            </>
          )}
          <div className="between">
            <button disabled={!step} onClick={() => advance(step - 1)}>
              <ArrowLeft size={16} />
              이전
            </button>
            {step < 4 && (
              <button className="primary" onClick={() => advance(step + 1)}>
                다음 · {steps[step + 1]}
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </section>
        <aside className="lesson5 stack">
          <span className="over5">
            {r.grade}학년 · {count}명
          </span>
          <h2>{o.name || "수업 이름"}</h2>
          <p>
            {goal} · {lesson ? lesson[0] + "분 수업" : "직접 설정"}
          </p>
          <dl>
            {[
              ["글쓰기", o.minutes + "분"],
              ["목표 분량", o.words + "자"],
              ["글감", o.prompts.length + "개"],
              ["읽을 작품", tasks + "편씩"],
              ["심사", friendly(o) ? "감상 중심" : o.judging],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <button onClick={() => show(!peek)} aria-expanded={peek}>
            글감 {peek ? "접기" : "미리보기"}
          </button>
          {peek && o.prompts.map((p) => <small key={p}>{p}</small>)}
          <button
            className="gold"
            disabled={pending}
            onClick={() => open(true)}
          >
            {pending ? "확인 중…" : "이대로 수업 시작"}
            <ArrowRight size={18} />
          </button>
          {warn && <p role="alert">{warn}</p>}
          <small>
            {saved ? "이 탭에 설정 자동 저장 · " : ""}시작하면 오늘의 수업으로
            안내해요.
          </small>
        </aside>
      </div>
    </div>
  );
}

export function MobileBar({
  r,
  current,
  student,
  go,
  pick,
  tab,
  more,
  pane,
  selectPane,
}: any) {
  if (
    [
      "write",
      "judge",
      "review",
      "reflect",
      "board",
      "create",
      "copy",
      "settings",
    ].includes(tab)
  )
    return null;
  const active = ordered(r).filter((c) => !c.stored && c.stage);
  const c =
    current ||
    active.find((c) => c.id === r.today) ||
    active.find((c) => c.stage < 5) ||
    active[0];
  function work(x: Contest) {
    return x.works.find((w) => w.author === student);
  }
  const writing = active.find(
    (x) => writingOpen(x, student) && !x.suspended && !work(x)?.submitted,
  );
  const reading =
    active.find(
      (x) =>
        x.stage === 2 &&
        !x.suspended &&
        x.tasks[student]?.some(
          (k) =>
            !x.reviews.some(
              (v) => v.by === student && v.work === k && !v.invalid,
            ),
        ),
    ) ||
    active.find(
      (x) => x.stage === 2 && !x.suspended && x.tasks[student]?.length,
    );
  const links: any[] = student
    ? [
        [Home, "홈", "student"],
        [PenLine, "글쓰기", "write", writing],
        [BookOpen, "친구 글", "review", reading],
        [Library, "내 작품", "mine"],
      ]
    : [
        [Home, "학급", "class"],
        [GraduationCap, "수업", c ? "manage" : "create", c],
        [NotebookPen, "작품", "manage", c, "works"],
        [ClipboardCheck, "심사", "manage", c, "audit"],
      ];
  return (
    <div className="mobile5" role="navigation" aria-label="자주 쓰는 메뉴">
      {links.map(([Icon, label, to, x, part]) => (
        <button
          key={label}
          aria-current={
            tab === to && (to !== "manage" || pane === (part || "overview"))
              ? "page"
              : undefined
          }
          disabled={
            (["review", "write", "manage"].includes(to) && !x) ||
            (part === "audit" && x?.stage < 2)
          }
          onClick={() => {
            if (x) {
              pick(x.id, to);
              if (to === "manage") selectPane(part || "overview");
            } else go(to);
          }}
        >
          <Icon size={20} />
          {label}
        </button>
      ))}
      <button onClick={more}>
        <Ellipsis size={20} />
        더보기
      </button>
    </div>
  );
}
export function StudentPath({ t, id }: { t: Contest; id: string }) {
  const w = t.works.find((x) => x.author === id);
  const tasks = t.tasks[id] || [],
    done = tasks.filter((k) =>
      t.reviews.some((v) => v.by === id && v.work === k && !v.invalid),
    ).length;
  const current = t.stage <= 1 ? 0 : t.stage < 5 ? 1 : 2;
  const items = [
    ["글쓰기", w?.submitted],
    ["친구 글 읽기", !!tasks.length && done === tasks.length],
    ["고쳐쓰기", completed(t, w)],
  ];
  return (
    <div className="path5">
      {items.map(([text, ok], i) => (
        <span
          key={i}
          aria-current={current === i ? "step" : undefined}
          data-done={!!ok}
        >
          <i>{ok ? <Check size={14} /> : i + 1}</i>
          {text}
        </span>
      ))}
    </div>
  );
}
export function GrowthChart({ rows }: any) {
  const records = [...rows]
    .filter((x) => x.w.approved)
    .sort((a, b) => a.t.created - b.t.created);
  if (!records.length) return null;
  const monthly = new Map<string, number>();
  let comments = 0,
    done = 0;
  for (const { t, w } of records) {
    const dt = new Date(t.created || w.activity || 0);
    const label = dt.getFullYear() + "." + (dt.getMonth() + 1);
    monthly.set(
      label,
      (monthly.get(label) || 0) +
        (w.totals?.chars ?? units(w.revision || w.body).chars),
    );
    comments += w.growth?.fixes ?? w.corrections?.length ?? 0;
    done +=
      w.growth?.applied ?? w.corrections?.filter((v) => v.after).length ?? 0;
  }
  const top = Math.max(1, ...monthly.values()),
    ratio = comments ? Math.round((100 * done) / comments) : 0;
  return (
    <div className="insights5">
      <section>
        <h3>월별 글쓰기 분량</h3>
        {Array.from(monthly).map(([month, n]) => (
          <div key={month} className="month5">
            <span>{month}</span>
            <meter min={0} max={top} value={n} aria-label={month + " 분량"} />
            <b>{n.toLocaleString()}자</b>
          </div>
        ))}
        <small>작품과 함께 살펴보는 분량 기록이에요.</small>
      </section>
      <section>
        <h3>첨삭 반영</h3>
        {comments ? (
          <div
            className="ring5"
            style={{
              background: "conic-gradient(#158276 " + ratio + "%,#e5eaf1 0)",
            }}
          >
            <b>{ratio}%</b>
          </div>
        ) : (
          <p>아직 첨삭이 없어요.</p>
        )}
        <small>{comments > 0 && done + "개 반영 / " + comments + "개"}</small>
      </section>
      <details>
        <summary>내 작품 연대기 · {records.length}편</summary>
        {records.map(({ w, t }) => (
          <div key={w.id} className="item">
            <small>{t.name}</small>
            <b>　{w.title}</b>
            {w.goalCheck && (
              <p>
                {w.goalCheck.text} · {w.goalCheck.met ? "달성" : "연습 중"}
              </p>
            )}
          </div>
        ))}
      </details>
    </div>
  );
}
export function PaperTools({
  size,
  font,
  space,
  setSpace,
  sheet,
  setSheet,
}: any) {
  return (
    <details className="type5">
      <summary>가　글자·종이</summary>
      <div className="row">
        <label>
          글자 {size}px
          <input
            type="range"
            min={16}
            max={30}
            step={1}
            value={size}
            onChange={(e) => font(+e.target.value)}
          />
        </label>
        <label>
          줄 간격 {space}
          <input
            type="range"
            min={1.5}
            max={2.5}
            step={0.1}
            value={space}
            onChange={(e) => setSpace(+e.target.value)}
          />
        </label>
        {["줄글", "원고지", "무지"].map((x, i) => (
          <button
            type="button"
            aria-pressed={sheet === i}
            onClick={() => setSheet(i)}
            key={x}
          >
            {x}
          </button>
        ))}
      </div>
    </details>
  );
}
export function Letters({ text }: { text: string }) {
  const [open, expand] = useState(false),
    [part, page] = useState(0);
  const rows: string[][] = [];
  if (open)
    for (const line of text.split("\n")) {
      const letters = Array.from(line);
      for (let k = 0; k < Math.max(1, letters.length); k += 10)
        rows.push(letters.slice(k, k + 10));
    }
  const at = Math.min(part, Math.max(0, Math.ceil(rows.length / 20) - 1));
  return (
    <details
      className="gridPreview5"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>원고지 미리보기 · 한 줄 10칸</summary>
      {rows.length > 20 && (
        <section className="row">
          <button type="button" disabled={!at} onClick={() => page(at - 1)}>
            앞장
          </button>
          {at + 1} / {Math.ceil(rows.length / 20)}
          <button
            type="button"
            disabled={(at + 1) * 20 >= rows.length}
            onClick={() => page(at + 1)}
          >
            뒷장
          </button>
        </section>
      )}
      <div aria-hidden>
        {rows.slice(at * 20, at * 20 + 20).map((r, i) => (
          <div key={i}>
            {Array.from({ length: 10 }, (_, j) => (
              <span key={j}>{r[j] || ""}</span>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}
export function ClassroomSummary({ r, go, pick, open }: any) {
  const c = ordered(r).find(
    (x) => !x.stored && x.stage > 0 && (x.id === r.today || x.stage < 5),
  );
  if (!c) return null;
  const active = r.roster.filter((x) => !x.absent),
    total = active.length;
  const sent = active.filter((s) =>
    c.works.some((w) => w.author === s.id && w.submitted),
  ).length;
  const need = closing(r, c);
  const pending = c.works.filter((w) => w.submitted && !w.approved).length;
  return (
    <section className="today5">
      <div className="stack">
        <span className="over5">
          {r.today === c.id ? "오늘의 수업" : "진행 중인 수업"}　·　
          {stages[c.stage]}
        </span>
        <h2>{c.name}</h2>
        <div className="between">
          <b>
            제출 {sent}/{total}명
          </b>
          <span>
            접속{" "}
            {
              active.filter(
                (x) => !x.leftAt && x.seen && Date.now() - x.seen < 180000,
              ).length
            }
            명
          </span>
        </div>
        <progress
          value={sent}
          max={Math.max(total, 1)}
          aria-label="제출 현황"
        />
        <div className="row">
          <button className="primary" onClick={() => open(c, "overview")}>
            대회 관리 <ArrowRight size={16} />
          </button>
          <button onClick={() => pick(c.id, "board")}>전자칠판</button>
        </div>
      </div>
      <div>
        <b>먼저 확인할 일</b>
        {[
          [Hand, "도움 요청", need.hands.length, "help"],
          [NotebookPen, "제출작 승인", pending, "works"],
          [
            ClipboardCheck,
            "심사평 확인",
            need.pending.length + need.reports.length,
            "audit",
          ],
        ].map(([Icon, name, n, key]: any) => (
          <button key={name} disabled={!n} onClick={() => open(c, key)}>
            <Icon size={18} />
            {name}
            <b>{n}</b>
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}
