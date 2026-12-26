"use client";
import {
  Reader,
  TeamPanel,
  LessonTools,
  Materials,
  Missions,
  ResultsControl,
  Daily,
  Publisher,
  Analytics,
  Again,
  CoverArt,
  Wall,
  TeacherCoach,
  StudentCoach,
} from "./classroom";
import { askFirst, askText, inform } from "./dialogs";
import {
  useState as state,
  useEffect as effect,
  useRef,
  createContext,
  useContext,
} from "react";
import {
  BookOpen,
  Feather,
  ArrowRight,
  GraduationCap,
  PenLine,
  ChevronRight,
  Plus,
  Trophy,
  LogOut,
  CircleHelp,
  Shuffle,
  X,
  Download,
  Settings,
  Printer,
  Maximize,
  Star,
  Clock3,
  Check,
  Users,
  Eye,
  Camera,
} from "lucide-react";
import {
  durations,
  timedLesson,
  descriptor,
  formats,
  formatOptions,
  lessons,
} from "../lib/lessons";
import { combine, divide, applyParts } from "../lib/parts";
import {
  pending as checkStage,
  balanced,
  allNotes,
  qualify,
  reviewGroup,
  friendly,
  limits,
  timeLeft,
  allowedReview,
} from "../lib/model";
import { saveLocal, readLocal, dropLocal, tidyLocal } from "../lib/vault";
import { lateOpen, writingOpen } from "../lib/model";
import QRCode from "qrcode";
import { program, tracks, courses } from "../lib/program";
import { preset, prompts, titles, topics } from "../lib/catalog";
import {
  judging,
  methods,
  modes,
  awards,
  questions,
  grade,
  left,
  timeText,
  units,
  maximum,
  sum,
  stages,
  round,
  type Room,
  type Work,
  type Options,
  type Contest,
} from "../lib/model";
import { download, excel, readNames, hwpx, printPages } from "./output";
import {
  growthRecord,
  recommend,
  ordered,
  fairness,
  remainingSteps,
  completed,
} from "../lib/round4";
import {
  ReaderStats,
  Marked,
  ChangeText,
  FairPanel,
  FinishPanel,
  ClassControls,
  Deadline,
} from "./round4";
import {
  MobileBar,
  StudentPath,
  GrowthChart,
  PaperTools,
  Letters,
  ClassroomSummary,
  QuickStart,
  ReadingSettings,
  useSetting,
} from "./studio";
import { motion } from "motion/react";
type Data = {
  vault?: string;
  teacher?: boolean;
  student?: string;
  name?: string;
  rooms?: { name: string; code: string }[];
  room?: Room;
};
const Ctx = createContext<any>({});
const useApp = () =>
  useContext(Ctx) as {
    pane: string;
    selectPane: (s: string) => void;
    vault: string;
    r: Room;
    c: Contest;
    id: string;
    go: (t: string) => void;
    send: (a: string, o?: any) => Promise<any>;
    pick: (cid: string, t: string) => void;
    msg: (s: string) => void;
    guard: { current: null | (() => Promise<boolean>) };
  };
async function request(action: string, v: any = {}) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...v, action }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "연결 오류");
  return data;
}
function Field({ label, children }: any) {
  return (
    <label>
      <span>{label}</span>
      {children}
    </label>
  );
}
function Select({ value, set, items }: any) {
  return (
    <select value={value} onChange={(e) => set(e.target.value)}>
      {items.map((t) => (
        <option key={t}>{t}</option>
      ))}
    </select>
  );
}
function Num({ value, set, max = 100 }: any) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min="0"
      max={max}
      value={value || ""}
      placeholder="0"
      onChange={(e) => set(+e.target.value)}
    />
  );
}
function Qr({ code }: { code: string }) {
  const [src, update] = state("");
  effect(() => {
    QRCode.toDataURL(location.origin + "/?join=" + code, {
      margin: 1,
      width: 220,
    }).then(update);
  }, [code]);
  return src ? <img className="qr" src={src} alt="학생 입장 QR" /> : null;
}
function Photo({ picture }: { picture: string }) {
  const { r } = useApp();
  const [src, update] = state("");
  effect(() => {
    if (picture)
      request("photo", { code: r.code, picture })
        .then((x) => update(x.photo))
        .catch(() => {});
  }, [picture, r.code]);
  const [angle, rotate] = state(0),
    [zoom, enlarge] = state(false);
  return src ? (
    <div className={zoom ? "zoomed" : "picture"}>
      <button type="button" onClick={() => enlarge(!zoom)}>
        {zoom ? "사진 닫기" : "확대"}
      </button>
      <button type="button" onClick={() => rotate((angle + 90) % 360)}>
        회전
      </button>
      <img
        className="photo"
        style={{ transform: "rotate(" + angle + "deg)" }}
        src={src}
        alt="작품 사진"
      />
    </div>
  ) : null;
}
function Timer({ c }: { c: Contest }) {
  const { id } = useApp();
  const [, tick] = state(0);
  effect(() => {
    const i = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(i);
  }, []);
  return (
    <span
      className={
        "timer" +
        (c.end && !c.suspended && timeLeft(c, id) <= 600 ? "" : " calm5")
      }
    >
      <Clock3 size={19} />
      {c.suspended
        ? "수업 중단"
        : !c.end
          ? "정지 " + timeText(timeLeft(c, id))
          : timeText(timeLeft(c, id))}{" "}
      {c.end && !c.suspended && timeLeft(c, id) <= 600 ? (
        <small aria-live="polite">
          {timeLeft(c, id) === 0
            ? "시간 종료"
            : timeLeft(c, id) <= 60
              ? "1분 전"
              : timeLeft(c, id) <= 300
                ? "5분 전"
                : "10분 전"}
        </small>
      ) : null}
    </span>
  );
}
function Guide() {
  return (
    <section className="panel guide">
      <h2>처음 함께하는 작가를 위해</h2>
      {[
        "선생님은 전용 계정을 만들고 학급 이름과 인원을 정하세요. 명단 없이 번호만으로도 시작할 수 있어요.",
        "대회 양식과 글감을 고르고 글쓰기를 시작하세요. 참가 카드의 개인 번호는 본인에게만 알려 주세요.",
        "학생은 참가 코드와 개인 입장번호로 입장해요. 이름을 숨긴 필명으로 글감을 고르고 작품을 제출하세요.",
        "종이 수업은 작품마다 임의 번호를 적고 돌려 읽으세요. 선생님이 작품을 승인하면 심사가 시작돼요.",
        "작품 번호를 확인하고 점수와 따뜻한 한 줄 평을 남겨 주세요. 자기 점수는 합산하지 않아요.",
        "선생님이 심사와 시상 내역을 확인한 뒤 결과를 공개해요. 내 작품에서 심사평을 읽고 더 좋은 글로 다듬어 보세요.",
      ].map((x, i) => (
        <p key={x}>
          <b>{i + 1}</b>
          {x}
        </p>
      ))}
      <hr />
      <p>
        작품에 실명과 연락처를 적지 마세요. 필체와 본문으로 작가가 짐작될 수
        있어요. 공용 기기에서는 꼭 로그아웃하세요. 학급 자료는 담당 교사가
        관리실에서 삭제할 수 있어요.
      </p>
    </section>
  );
}
function Home({ open, trial }: any) {
  return (
    <main className="home">
      <section className="hero">
        <div className="headline">
          <div className="eyebrow">
            <Star size={15} fill="currentColor" /> 우리 반 문학제
          </div>
          <h1>
            엽쌤스쿨배
            <br />
            <em>글쓰기 대회</em>
          </h1>
          <p>우리 반 모두가 작가이자 심사위원이 되는 시간</p>
          <button className="outline" onClick={trial}>
            선생님 체험하기 <ArrowRight size={17} />
          </button>
        </div>
        <img src="/festival.svg" alt="펼쳐진 책 위의 황금 트로피와 깃펜" />
      </section>
      <div className="entries">
        {[
          ["학생 참가하기", "참가 코드로 작가실에 입장해요."],
          ["선생님 시작하기", "학급을 만들고 대회를 열어요."],
        ].map(([title, text], i) => (
          <button
            key={i}
            className="entry"
            onClick={() => open(i ? "teacher" : "join")}
          >
            <span className="tile">{i ? <GraduationCap /> : <PenLine />}</span>
            <span>
              <strong>{title}</strong>
              <small>{text}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="homeFoot">
        <span>✦</span> 글감 500개 <i /> 대회 12종 <i /> 학급 작품집{" "}
        <span>✦</span>
      </div>
      <p className="ysFoot">
        © 2026 엽쌤. All rights reserved. ·{" "}
        <a href="https://gmlduqzhd123-lab.github.io/YScode/">
          엽쌤의 다른 앱 보기 →
        </a>
      </p>
    </main>
  );
}
function Auth({ tab, code, login }: any) {
  const [signup, toggle] = state(false),
    join = tab === "join";
  const [user, setU] = state(join ? code : ""),
    [pass, setP] = state("");
  const google = useRef<HTMLDivElement>(null);
  effect(() => {
    if (!join && process.env.NEXT_PUBLIC_GOOGLE_ID) {
      const tag = document.createElement("script");
      tag.src = "https://accounts.google.com/gsi/client";
      tag.onload = () => {
        const g = (window as any).google.accounts.id;
        g.initialize({
          client_id: process.env.NEXT_PUBLIC_GOOGLE_ID,
          callback: (r) => login("google", r),
        });
        if (google.current)
          g.renderButton(google.current, { theme: "outline" });
      };
      document.head.appendChild(tag);
      return () => tag.remove();
    }
  }, [join]);
  return (
    <form
      className="panel narrow stack"
      onSubmit={(e) => {
        e.preventDefault();
        login(
          join ? "join" : signup ? "signup" : "login",
          join ? { code: user, pin: pass } : { name: user, pass },
        );
      }}
    >
      <h2>
        {join
          ? "학생 참가하기"
          : signup
            ? "선생님 계정 만들기"
            : "선생님 로그인"}
      </h2>
      <Field label={join ? "참가 코드" : "선생님 아이디"}>
        <input
          required
          maxLength={join ? 6 : 48}
          placeholder={join ? "학급 코드 6자리" : "3자 이상"}
          value={user}
          onChange={(e) =>
            setU(join ? e.target.value.toUpperCase() : e.target.value)
          }
          autoComplete={join ? "off" : "username"}
        />
      </Field>
      <Field label={join ? "개인 입장번호" : "비밀번호"}>
        <input
          type="password"
          required
          inputMode={join ? "numeric" : "text"}
          placeholder={join ? "8자리 숫자" : "8자 이상"}
          value={pass}
          onChange={(e) => setP(e.target.value)}
          autoComplete={
            join ? "off" : signup ? "new-password" : "current-password"
          }
        />
      </Field>
      <button className="primary">
        {join ? "작가실 입장" : signup ? "계정 만들기" : "로그인"}{" "}
        <ArrowRight size={18} />
      </button>
      {!join && (
        <>
          <div ref={google} />
          <button
            type="button"
            className="soft"
            onClick={() => toggle(!signup)}
          >
            {signup ? "이미 계정이 있어요" : "처음 오셨나요? 계정 만들기"}
          </button>
        </>
      )}
    </form>
  );
}
function Classes({ data, login }: any) {
  const [n, count] = state(24),
    [names, setNames] = state("");
  return (
    <div className="split">
      <section>
        <h2>내 학급</h2>
        <TeamPanel />
        {data.rooms.length === 0 && (
          <p>
            첫 학급을 만들면 이곳에 나타나요.
            <br />
            <button
              className="bare"
              onClick={async () => {
                if (await askFirst("비어 있는 선생님 계정을 삭제할까요?"))
                  login("eraseAccount");
              }}
            >
              계정 삭제
            </button>
          </p>
        )}
        {data.rooms.map((r) => (
          <button
            className="entry"
            key={r.code}
            onClick={() => login("read", { code: r.code })}
          >
            <span className="tile">
              <Users />
            </span>
            <span>
              <strong>{r.name}</strong>
              <small>{r.code}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </section>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          login("addRoom", {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            count: n,
            names: names.split("\n"),
          });
        }}
      >
        <h3>새 학급 만들기</h3>
        <Field label="학급 이름">
          <input name="name" required placeholder="예) 엽쌤스쿨 4기" />
        </Field>
        <div className="cols">
          <Field label="학년">
            <select name="grade" defaultValue="5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}학년
                </option>
              ))}
            </select>
          </Field>
          <Field label="학생 수 (최대 50명)">
            <Num value={n} max={50} set={count} />
          </Field>
        </div>
        <Field label="보상 단위">
          <input name="unit" defaultValue="엽전" />
        </Field>
        <details>
          <summary>명단 입력 · 엑셀 불러오기</summary>
          <p>
            첫 열에 한 줄에 한 명씩 넣어 주세요. 비워 두면 번호를 사용합니다.
          </p>
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                try {
                  const a = await readNames(f);
                  setNames(a.join("\n"));
                  count(a.length);
                } catch {
                  await inform("명단을 읽지 못했어요.");
                }
            }}
          />
          <textarea value={names} onChange={(e) => setNames(e.target.value)} />
        </details>
        <button className="primary">
          <Plus size={17} /> 학급 만들기
        </button>
      </form>
    </div>
  );
}
export default function App() {
  const [exhibit, display] = state<any>(null);
  const [more, menu] = state(false),
    [pane, selectPane] = state("overview");
  const toggleMore = () => {
    menu((x) => !x);
    window.scrollTo(0, 0);
  };

  effect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") menu(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const [data, setData] = state<Data>({}),
    [tab, setTab] = state("home"),
    [cid, choose] = state(""),
    [helpCid, routeHelp] = state(""),
    [code, joinCode] = state(""),
    [message, msg] = state(""),
    [busy, wait] = state(false),
    [qrOpen, setQr] = state(false),
    [guide, help] = state(false);
  effect(() => {
    menu(false);
  }, [tab]);
  const guard = useRef<null | (() => Promise<boolean>)>(null);
  const syncTag = useRef(""),
    rev = useRef(0),
    r = data.room!,
    c =
      r && data.student && (tab === "student" || !cid)
        ? r.contests.find((x) => x.id === helpCid && x.stage && !x.stored) ||
          ordered(r)[0]
        : r?.contests.find((t) => t.id === cid) || r?.contests[0];
  const [, recheck] = state(0);
  effect(() => {
    if (!r || !data.student) return;
    const at = r.contests
      .flatMap((x) =>
        x.suspended ? [] : [x.closeAt, x.lateUntil?.[data.student!]],
      )
      .filter((x) => x && x > Date.now()) as number[];
    if (!at.length) return;
    const timer = setTimeout(
      () => recheck((x) => x + 1),
      Math.min(2147483647, Math.min(...at) - Date.now() + 30),
    );
    return () => clearTimeout(timer);
  });
  const latestRoom = useRef(r);
  latestRoom.current = r;
  effect(() => {
    routeHelp("");
  }, [r?.today]);
  function go(v) {
    if (v === "student") routeHelp("");
    if (guard.current && tab !== v) {
      const flush = guard.current;
      void flush().then((ok) => {
        if (ok && guard.current === flush) {
          guard.current = null;
          go(v);
        } else if (!ok)
          msg(
            "저장하지 못했어요. 연결을 확인한 뒤 다시 시도하거나 원고를 내려받으세요.",
          );
      });
      return;
    }
    if (v === "book" && r?.contests.some((x) => x.summaryOnly)) {
      send("read", { library: true }).then((d) => {
        if (d) {
          setTab("book");
          window.scrollTo(0, 0);
        }
      });
      return;
    }
    if (v === "board" || v === "museum") msg("");
    setTab(v);
    window.scrollTo(0, 0);
  }
  function pick(k, t) {
    if (t === "manage") selectPane("overview");
    choose(k);
    go(t);
  }
  async function login(a, v = {}, forced = false) {
    if (
      a === "logout" &&
      !forced &&
      guard.current &&
      !(await guard.current())
    ) {
      msg("저장하지 못했어요. 임시 저장을 다시 누르거나 원고를 내려받으세요.");
      return;
    }
    wait(true);
    rev.current++;
    syncTag.current = "";
    try {
      const d = await request(
        a,
        a === "logout" ? { ...v, actor: data.student || "teacher" } : v,
      );
      if (a === "logout" || a === "eraseAccount") {
        if (!data.student)
          try {
            for (const key of Object.keys(sessionStorage))
              if (key.startsWith("setup5:")) sessionStorage.removeItem(key);
          } catch {}
        guard.current = null;
        await tidyLocal().catch(() => {});
        setData({});
        choose("");
        history.replaceState(null, "", "/");
        setQr(false);
        go("home");
        return;
      }
      if (d.student || d.teacher || d.room) {
        if (a === "join") history.replaceState(null, "", "/");
        setData((old) => (d.student ? d : { ...old, ...d, room: d.room }));
        choose("");
        go(d.student ? "student" : d.room ? "class" : "classes");
      }
    } catch (e: any) {
      msg(
        /[가-힣]/.test(e.message)
          ? e.message
          : "연결을 확인한 뒤 다시 시도해 주세요.",
      );
    } finally {
      wait(false);
    }
  }
  async function send(a, v = {}) {
    const tick = ++rev.current,
      baseTag = syncTag.current,
      baseRoom = latestRoom.current;
    syncTag.current = "";
    try {
      const d = await request(a, {
        code: r?.code,
        cid: c?.id,
        library: tab === "book",
        ...v,
        actor: data.student || "teacher",
        tag: baseTag,
        focus: [
          "manage",
          "write",
          "review",
          "judge",
          "reflect",
          "board",
        ].includes(tab)
          ? cid
          : "",
      });
      if (d.patch) d.room = combine(applyParts(divide(baseRoom), d.patch));
      if (tick === rev.current && d.tag) syncTag.current = d.tag;
      if (tick === rev.current && d.room) setData((old) => ({ ...old, ...d }));
      if (a === "transfer") {
        setData(d);
        choose("");
        go("class");
      }
      if (a === "delete") {
        setData(d);
        go("classes");
      }
      if (a === "series")
        try {
          sessionStorage.removeItem("setup5:" + r.code);
        } catch {}
      if (a === "create") pick(d.room.contests[0].id, "manage");
      return d;
    } catch (e: any) {
      msg(
        /[가-힣]/.test(e.message)
          ? e.message
          : "연결을 확인한 뒤 다시 시도해 주세요.",
      );
      return null;
    }
  }
  effect(() => {
    if (location.hash.startsWith("#read=")) {
      const [code, token] = location.hash.slice(6).split(".");
      display({ title: "전시를 여는 중…" });
      request("exhibition", { code, token })
        .then((x) => display(x.item))
        .catch(() =>
          display({ title: "공유가 종료되었거나 주소가 올바르지 않아요." }),
        );
      return;
    }
    const code = new URLSearchParams(location.search).get("join");
    if (code) {
      joinCode(code);
      go("join");
    } else login("session");
  }, []);
  effect(() => {
    if (!message) return;
    const t = setTimeout(() => msg(""), 4500);
    return () => clearTimeout(t);
  }, [message]);
  effect(() => {
    if (
      !r ||
      ![
        "student",
        "museum",
        "mine",
        "daily",
        "publisher",
        "manage",
        "board",
        "class",
        "review",
        "write",
        "reflect",
        "judge",
        "roster",
      ].includes(tab)
    )
      return;
    syncTag.current = "";
    let closed = false,
      stream: EventSource | undefined,
      loading = false,
      version = -1;
    async function sync() {
      if (closed || document.hidden || loading) return;
      const stamp = rev.current;
      loading = true;
      try {
        const d = await request("sync", {
          actor: data.student || "teacher",
          saving: !!document.querySelector('[data-saving="true"]'),
          code: r.code,
          tag: syncTag.current,
          focus: [
            "write",
            "review",
            "judge",
            "reflect",
            "board",
            "manage",
          ].includes(tab)
            ? cid
            : "",
        });
        if (!closed && stamp === rev.current) {
          syncTag.current = d.tag;
          version = d.rev;
          if (d.room || Object.keys(d.patch || {}).length)
            setData((old) => ({
              ...old,
              room: d.room || combine(applyParts(divide(old.room), d.patch)),
            }));
        }
      } catch (e: any) {
        if (closed || stamp !== rev.current) return;
        if (/입장|권한|로그인/.test(e.message)) {
          msg("접속이 종료되었습니다.");
          await login("logout", {}, true);
        } else msg("연결을 확인하고 있어요.");
      } finally {
        loading = false;
      }
    }
    function watch() {
      stream?.close();
      if (closed || document.hidden) return;
      sync();
      if (typeof EventSource !== "undefined") {
        stream = new EventSource("/api?watch=" + r.code);
        stream.onmessage = (e) => {
          if (Number(e.data) !== version) sync();
        };
        stream.onerror = () => {
          if (stream?.readyState === 2) sync();
        };
      }
    }
    watch();
    const timer = setInterval(sync, 25000);
    let pulse: ReturnType<typeof setTimeout>;
    const observer = new MutationObserver(() => {
      clearTimeout(pulse);
      pulse = setTimeout(sync, 400);
    });
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-saving"],
    });
    document.addEventListener("visibilitychange", watch);
    window.addEventListener("online", watch);
    return () => {
      closed = true;
      stream?.close();
      observer.disconnect();
      clearTimeout(pulse);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", watch);
      window.removeEventListener("online", watch);
    };
  }, [r?.code, tab, cid]);
  effect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (document.querySelector('[data-saving="true"]')) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const logoutAt = data.student ? r?.roster[0]?.logoutAt : 0;
  effect(() => {
    if (!logoutAt) return;
    void guard.current?.();
    const end = setTimeout(
      () => {
        void login("logout", {}, true);
      },
      Math.max(0, logoutAt - Date.now()),
    );
    return () => clearTimeout(end);
  }, [logoutAt]);
  const home = () =>
    go(
      data.student
        ? "student"
        : r
          ? "class"
          : data.teacher
            ? "classes"
            : "home",
    );
  return exhibit ? (
    <main>
      <div className="panel narrow stack">
        <small>우리 반 문학관</small>
        <h1>{exhibit.title}</h1>
        <b>{exhibit.pen}</b>
        <article>{exhibit.body}</article>
        <a href="/">첫 화면으로</a>
      </div>
    </main>
  ) : (
    <Ctx.Provider
      value={{
        r,
        c,
        pane,
        selectPane,
        vault: data.vault,
        id: data.student || "teacher",
        go,
        pick,
        send,
        msg,
        guard,
      }}
    >
      {tab !== "board" && (
        <header className={r ? "shell5" : ""}>
          <div>
            <button className="brand" onClick={home}>
              <span>
                <Feather size={21} />
              </span>
              엽쌤스쿨 <b>글쓰기 대회</b>
            </button>
            {r && (
              <button
                className="menuToggle5"
                aria-expanded={more}
                onClick={toggleMore}
              >
                {more ? "닫기" : "메뉴"}
              </button>
            )}
            <nav
              className={more ? "open5" : ""}
              onClick={(e) => {
                if ((e.target as Element).closest("button")) menu(false);
              }}
            >
              {r && <ReadingSettings />}
              <button className="ysBtn" data-ys-install="">
                📲 <span>앱 </span>설치
              </button>
              {data.teacher && r ? (
                <button
                  className="ysBtn"
                  onClick={() => setQr(true)}
                  aria-label="학생 입장 QR"
                >
                  학급 QR
                </button>
              ) : (
                <button
                  className="ysBtn"
                  data-qr=""
                  aria-label="앱 첫 화면 QR 코드로 접속"
                >
                  📱 QR
                </button>
              )}
              {data.teacher && r && (
                <button
                  onClick={async () => {
                    if (guard.current) {
                      if (!(await guard.current())) {
                        msg("채점 저장을 확인하세요.");
                        return;
                      }
                      guard.current = null;
                    }
                    setData({ ...data, room: undefined });
                    go("classes");
                  }}
                >
                  내 학급
                </button>
              )}
              <button onClick={() => help(true)}>
                <CircleHelp size={18} />
                <span>사용법</span>
              </button>
              {(data.teacher || data.student) && (
                <button
                  disabled={busy}
                  aria-label="로그아웃"
                  onClick={() => login("logout")}
                >
                  <LogOut size={18} />
                </button>
              )}
            </nav>
          </div>
        </header>
      )}
      {qrOpen && data.teacher && r && <Entrance close={() => setQr(false)} />}
      {tab === "home" ? (
        <Home open={go} trial={() => login("demo")} />
      ) : (
        <main
          className={
            tab === "board"
              ? "full"
              : r
                ? "workspace5 tab5-" +
                  tab +
                  (parseInt(r.grade) <= 2
                    ? " junior5"
                    : parseInt(r.grade) < 5
                      ? " middle5"
                      : "")
                : ""
          }
        >
          {!["classes", "class", "student", "board"].includes(tab) && (
            <button
              className="bare"
              onClick={() =>
                c && ["results", "print", "judge"].includes(tab)
                  ? go("manage")
                  : home()
              }
            >
              ←{" "}
              {r
                ? data.student
                  ? "작가실"
                  : c && ["results", "print", "judge"].includes(tab)
                    ? "대회 관리"
                    : "학급으로"
                : "처음으로"}
            </button>
          )}
          {["teacher", "join"].includes(tab) && (
            <Auth tab={tab} code={code} login={login} />
          )}
          {tab === "classes" && <Classes data={data} login={login} />}
          {r && tab === "class" && <Dashboard />}
          {r && tab === "mine" && <MyWorks />}
          {r && tab === "daily" && (
            <Daily
              r={r}
              id={data.student || "teacher"}
              vault={data.vault}
              {...{ send, go, guard }}
            />
          )}
          {r && data.student && tab === "publisher" && (
            <Publisher r={r} id={data.student} {...{ send, go }} />
          )}
          {r && ["create", "copy", "settings"].includes(tab) && (
            <Editor tab={tab} />
          )}
          {r && tab === "roster" && <Roster />}
          {tab === "student" &&
            r &&
            r.contests.filter((t) => !t.stored && t.stage).length > 1 && (
              <label>
                도움을 요청할 수업{" "}
                <select
                  value={c?.id}
                  onChange={(e) => routeHelp(e.target.value)}
                >
                  {ordered(r)
                    .filter((t) => t.stage && !t.stored)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
          {!!logoutAt && (
            <div role="alert" className="announce">
              선생님이 {new Date(logoutAt).toLocaleTimeString("ko")}에 접속을
              종료해요. 지금 저장해 주세요.
            </div>
          )}
          {data.student && r && <StudentTools />}
          {r && tab === "student" && <StudentHome />}
          {c && tab === "manage" && <Manage key={c.id} />}
          {data.student &&
            c &&
            ["write", "review", "reflect"].includes(tab) && (
              <Deadline c={c} guard={guard} />
            )}
          <div inert={!!(data.student && c?.suspended)}>
            {c && tab === "write" && <Writer key={c.id} />}
            {c && ["review", "judge"].includes(tab) && <Judge />}
            {c && tab === "results" && <Results />}
            {c &&
              tab === "reflect" &&
              (c.stage >= 5 &&
              c.works.some((w) => w.author === data.student && w.approved) ? (
                <Reflection />
              ) : (
                <p>대회 상태가 바뀌었어요. 작가실로 돌아가세요.</p>
              ))}
          </div>
          {c &&
            data.student &&
            c.suspended &&
            ["write", "review", "reflect"].includes(tab) && (
              <div className="lessonLock" role="alert">
                <section className="panel stack">
                  <h2>{c.explanation ? "설명 시간" : "수업 중단"}</h2>
                  <p>
                    {c.explanation ||
                      "선생님이 수업을 재개하면 이어서 활동해요."}
                  </p>
                </section>
              </div>
            )}
          {c && tab === "board" && <Board />}
          {r && tab === "book" && <Book />}
          {r && tab === "museum" && <Museum />}
        </main>
      )}
      {r && (
        <MobileBar
          current={tab === "manage" ? c : undefined}
          {...{ r, tab, go, pick, pane, selectPane }}
          student={data.student}
          more={toggleMore}
        />
      )}
      {guide && (
        <div className="shade" onClick={() => help(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <button onClick={() => help(false)}>
              <X /> 닫기
            </button>
            <Guide />
          </div>
        </div>
      )}
      {(message || busy) && (
        <div className="toast" role="status" onClick={() => msg("")}>
          {message || "잠시만 기다려 주세요."}
        </div>
      )}
    </Ctx.Provider>
  );
}

function Dashboard() {
  const { r, pick, go, send, selectPane } = useApp();
  const [filter, chooseGroup] = state("전체");
  const group = (c: Contest) =>
    c.stored
      ? "보관함"
      : !c.stage
        ? c.start
          ? "예약"
          : "준비"
        : c.stage < 5
          ? "진행 중"
          : "지난 수업";
  const show = (c: Contest) => filter === "전체" || filter === group(c);
  return (
    <>
      <div className="banner">
        <div>
          <small>
            {r.grade}학년 · {r.roster.length}명의 작가{" "}
            {r.archived && " · 보관 중"}
          </small>
          <h1>{r.name}</h1>
          <div className="row">
            <button className="gold" onClick={() => go("create")}>
              <Plus />
              대회 만들기
            </button>
            <button onClick={() => go("roster")}>학급 관리</button>
            <button onClick={() => go("museum")}>우리 반 문학관</button>
            <button onClick={() => go("book")}>
              <BookOpen size={16} />
              작품집
            </button>
          </div>
        </div>
        <div className="join">
          <Qr code={r.code} />
          <strong title="학생 입장 코드">{r.code}</strong>
        </div>
      </div>
      <button onClick={() => go("daily")}>매일 글쓰기 · 답장</button>
      <ClassroomSummary
        r={r}
        go={go}
        pick={pick}
        open={(c, k) => {
          pick(c.id, "manage");
          selectPane(k);
        }}
      />
      <div className="between">
        <h2>우리 반 대회</h2>
        <button className="soft" onClick={() => send("read")}>
          새로고침
        </button>
      </div>
      {Array.from(
        new Set(r.contests.map((x) => x.seriesId).filter(Boolean)),
      ).map((series) => {
        const a = r.contests.filter((x) => x.seriesId === series),
          count = a.filter((x) => x.stage === 6 || x.stored).length;
        return (
          <details className="panel" key={series}>
            <summary>
              {a[0].term} · 마무리 단계 도달 {count}/8차시 (
              {Math.round((100 * count) / 8)}%)
            </summary>
            <progress max={8} value={count} />
            {a.map((x) => (
              <p key={x.id}>
                {x.name} · {x.rule} ·{" "}
                {x.start ? new Date(x.start).toLocaleString("ko") : "직접 시작"}{" "}
                · {stages[x.stage]}
              </p>
            ))}
            <button
              onClick={() => {
                sessionStorage.setItem("bookSeries", series!);
                go("book");
              }}
            >
              이 과정으로 학급 문집 만들기
            </button>
          </details>
        );
      })}
      {!r.contests.length && (
        <div className="panel empty">
          <Trophy size={38} />
          <h3>첫 대회를 열어 보세요.</h3>
          <p>12가지 대회 양식과 500개 글감이 준비되어 있어요.</p>
          <button className="primary" onClick={() => go("create")}>
            대회 만들기
          </button>
        </div>
      )}
      {!!r.contests.length && (
        <div className="pills5">
          {["전체", "진행 중", "준비", "예약", "지난 수업", "보관함"].map(
            (x) => (
              <button
                key={x}
                aria-pressed={filter === x}
                onClick={() => chooseGroup(x)}
              >
                {x}{" "}
                {
                  r.contests.filter((c) => x === "전체" || group(c) === x)
                    .length
                }
              </button>
            ),
          )}
        </div>
      )}
      {!r.contests.some(show) && r.contests.length > 0 && (
        <p>해당하는 수업이 없습니다.</p>
      )}
      <div className="cards">
        {ordered(r)
          .filter(show)
          .map((c) => (
            <section className="panel" key={c.id}>
              <span className="tag">
                {c.stored ? "보관함 · " : ""}
                {stages[c.stage]}
              </span>
              <h3>{c.name}</h3>
              {c.stage > 0 && !c.stored && (
                <button
                  onClick={() =>
                    send("today", { cid: c.id, remove: r.today === c.id })
                  }
                >
                  {r.today === c.id
                    ? "오늘의 수업 안내 해제"
                    : "오늘의 수업 지정 · 전체 안내"}
                </button>
              )}
              {c.stored ? (
                <button onClick={() => send("storeContest", { cid: c.id })}>
                  보관 해제
                </button>
              ) : (
                <>
                  <p>
                    {c.mode} · 제출 {c.works.filter((w) => w.submitted).length}
                    편
                  </p>
                  <div className="row">
                    <button
                      className="primary"
                      onClick={() => pick(c.id, "manage")}
                    >
                      대회 관리
                    </button>
                    <button onClick={() => pick(c.id, "board")}>
                      전자칠판
                    </button>
                    <button onClick={() => pick(c.id, "copy")}>복제</button>
                  </div>
                </>
              )}
            </section>
          ))}
      </div>
      <h2>작가별 성장 기록</h2>
      <Progress />
    </>
  );
}
function MyWorks() {
  const { r, id, pick } = useApp();
  const mine = r.contests.flatMap((t) =>
    t.works
      .filter((w) => w.author === id && w.submitted)
      .map((w) => ({ w, t })),
  );
  return (
    <div className="stack">
      <h1>내 작품과 성장 기록</h1>
      <section className="panel stack">
        <h2>제출한 글 {mine.length}편</h2>
        {mine.length === 0 && <p>제출한 작품이 여기에 모여요.</p>}
        {mine.map(({ w, t }) => (
          <details key={w.id} className="item">
            <summary>
              {w.title || numberOf(w)} · {t.name}
            </summary>
            <small>
              {w.pen} · {t.stored ? "보관함" : stages[t.stage]}
            </small>
            <article>{w.revision || w.body}</article>
            <Gallery w={w} />
            {!t.stored && w.approved && t.stage >= 5 && (
              <button onClick={() => pick(t.id, "reflect")}>
                심사평과 고친 글 보기
              </button>
            )}
          </details>
        ))}
      </section>
      <h2>성장 기록</h2>
      <Progress />
    </div>
  );
}
function Progress() {
  const { r, id } = useApp();
  const [period, choose] = state("전체");
  const terms = Array.from(new Set(r.contests.map((c) => c.term || "미지정")));
  const entries = r.contests.filter(
    (c) => period === "전체" || (c.term || "미지정") === period,
  );
  const summary = entries
    .filter((c) => c.stage >= 5)
    .map((c) => {
      const complete = c.works.filter((w) => w.approved),
        count = complete.length;
      return [
        c.name + (c.stored ? " · 보관" : ""),
        count + "편",
        round(
          sum(
            complete.map(
              (w) => w.totals?.chars ?? units(w.revision || w.body).chars,
            ),
          ) / Math.max(1, count),
        ) + "자",
        friendly(c)
          ? "감상"
          : round(
              sum(c.ranks.map((a) => a.percent)) / Math.max(1, c.ranks.length),
            ) + "점",
        complete.filter(
          (w) => w.totals?.revised || (w.revision && w.revision !== w.body),
        ).length + "편",
      ];
    });
  return (
    <section className="panel">
      <div className="between">
        <select
          aria-label="학기별 성장 기록"
          value={period}
          onChange={(e) => choose(e.target.value)}
        >
          {["전체", ...terms].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {id === "teacher" && !!summary.length && (
          <button
            onClick={() =>
              printPages("학급 성장 기록", [
                [
                  r.name + " · " + period,
                  "대회 / 제출 / 평균 분량 / 평균 점수 / 고쳐쓰기",
                  ...summary.map((x) => x.join(" · ")),
                  ...r.roster.map(
                    (s) => s.name + " · " + (s.goalText || "목표 작성 전"),
                  ),
                ],
              ])
            }
          >
            학급 성장 분석 인쇄
          </button>
        )}
      </div>
      {id === "teacher" && !!summary.length && (
        <details>
          <summary>학급 전체 변화</summary>
          <p>대회 / 제출 / 평균 분량 / 평균 점수 / 고쳐쓰기</p>
          {summary.map((x, i) => (
            <p className="item" key={i}>
              {x.join(" · ")}
            </p>
          ))}
        </details>
      )}
      {r.roster.map((s) => {
        const rows = entries
          .slice()
          .reverse()
          .flatMap((t) => {
            const w = t.works.find((w) => w.author === s.id);
            const a = t.ranks.find((x) => x.work === w?.id);
            return w?.approved &&
              (a ||
                (friendly(t) && t.stage === 6) ||
                (id !== "teacher" && t.stage >= 5))
              ? [
                  {
                    t:
                      !a && !friendly(t)
                        ? { ...t, purpose: "성장", format: "감상 중심" }
                        : t,
                    w,
                    a: a || { percent: 0 },
                  },
                ]
              : [];
          });
        return (
          <details key={s.id} open={id !== "teacher" && !!rows.length}>
            <summary>
              {s.name} · {rows.length}편{" "}
              {rows.some(({ t }) => !t.purpose || t.purpose === "대회") && (
                <>
                  {" "}
                  ·{" "}
                  {sum(
                    rows.map(
                      ({ t, w }) =>
                        t.reward *
                        (Number(!!t.awards[w.id]) +
                          Number(!!t.awardsExtra?.[s.id])),
                    ),
                  )}
                  {r.unit}
                </>
              )}
            </summary>
            <p>
              총{" "}
              {sum(
                rows.map(
                  (x) =>
                    x.w.totals?.chars ?? units(x.w.revision || x.w.body).chars,
                ),
              )}
              자 · 심사{" "}
              {sum(
                rows.map(
                  (x) =>
                    x.w.totals?.reviews ??
                    allNotes(x.t).filter((v) => v.by === s.id && !v.invalid)
                      .length,
                ),
              )}
              건
            </p>
            <Portfolio rows={rows} student={s} period={period} />
            {rows.map(({ t, w, a }, i) => {
              const prev = rows
                .slice(0, i)
                .reverse()
                .find(
                  (x) =>
                    !friendly(x.t) &&
                    !friendly(t) &&
                    JSON.stringify(x.t.rubric) === JSON.stringify(t.rubric) &&
                    t.weight === x.t.weight &&
                    t.method === x.t.method,
                );
              return (
                <div className="item" key={t.id}>
                  <b>
                    {t.term} {t.name} · {w.title} {t.stored && "· 보관함"}
                  </b>
                  {!friendly(t) && <progress max={100} value={a.percent} />}
                  <span>
                    {friendly(t) ? "감상 나눔" : a.percent + "점"}{" "}
                    {prev &&
                      " · 이전 대비 " +
                        (a.percent >= prev.a.percent ? "+" : "") +
                        round(a.percent - prev.a.percent)}{" "}
                    {(!t.purpose || t.purpose === "대회") && (
                      <>
                        {t.awards[w.id]} {t.awardsExtra?.[s.id]} ·{" "}
                        {(Number(!!t.awards[w.id]) +
                          Number(!!t.awardsExtra?.[s.id])) *
                          t.reward}
                        {r.unit}
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </details>
        );
      })}
    </section>
  );
}
function Roster() {
  const { r, send } = useApp();
  const [reveal, see] = state("");
  return (
    <>
      <h2>학급 관리 · {r.name}</h2>
      <div className="row">
        <button
          onClick={async () => {
            if (
              await askFirst(
                "학생들에게 저장 시간을 30초 준 뒤 접속을 종료할까요? 저장 중으로 표시된 학생 " +
                  r.roster.filter((s) => s.saving).length +
                  "명",
              )
            )
              send("logoutAll", { grace: true });
          }}
        >
          전체 로그아웃
        </button>
        <button
          onClick={async () => {
            if (
              await askFirst(
                "기다리지 않고 모든 접속을 종료할까요? 서버에 도착하지 않은 원고는 같은 기기에서 다시 입장해야 복구할 수 있어요.",
              )
            )
              send("logoutAll");
          }}
        >
          긴급 즉시 종료
        </button>
        <details>
          <summary>종료 전 저장·연결 확인</summary>
          <small>
            마지막 통신 기준입니다. 연결이 끊긴 기기의 최신 원고는 학생에게
            확인하세요.
          </small>
          {r.roster.map((s) => (
            <p key={s.id}>
              {s.name} ·{" "}
              {s.saving ? "저장 중" : s.seen ? "저장 대기 신호 없음" : "미접속"}{" "}
              · {s.seen ? new Date(s.seen).toLocaleTimeString("ko") : "—"}
            </p>
          ))}
        </details>
        <button onClick={() => see("")}>번호 모두 가리기</button>
      </div>
      <details>
        <summary>
          학년 말 자료 정리 · 사진 {r.uploads?.length || 0}/600장
        </summary>
        <div className="hint stack">
          <StoragePanel />
          <b>
            저장소 현황 · 대회 {r.contests.length}개 · 보관{" "}
            {r.contests.filter((x) => x.stored).length}개
          </b>
          <label>
            대회별 복원 지점{" "}
            <select
              value={r.keep || 2}
              onChange={async (e) => {
                const value = +e.target.value;
                if (
                  value >= (r.keep || 2) ||
                  (await askFirst("오래된 복원 지점부터 지울까요?"))
                )
                  send("keep", { value });
              }}
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}개
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={async () => {
              if (
                await askFirst(
                  "새로 올린 지 하루가 지난 미사용 사진을 최대 30장까지 정리합니다. 작품과 백업에 포함된 사진은 유지합니다.",
                )
              ) {
                const d = await send("tidy");
                if (d) await inform(d.removed + "장을 정리했습니다.");
              }
            }}
          >
            미사용 사진 정리
          </button>
        </div>
        <p>
          결과표와 동의한 작품을 내려받고 입장 종료일을 정하세요. 학급 보관 시
          학생 접속이 중단됩니다. 보관 기한이 끝나면 학급을 삭제하세요.
        </p>
      </details>
      <div className="panel stack">
        <div className="row">
          <button
            className="primary"
            onClick={() =>
              QRCode.toDataURL(location.origin + "/?join=" + r.code, {
                width: 240,
                margin: 2,
              }).then((src) =>
                printPages(
                  "개인 입장 카드",
                  r.roster.map((x, i) => [
                    x.name,
                    "참가 코드 " + r.code,
                    "개인 입장번호 " + x.pin,
                    location.origin + "/?join=" + r.code,
                  ]),
                  "cards",
                  "A4",
                  "밤하늘",
                  r.roster.map(() => src),
                ),
              )
            }
          >
            입장 카드 인쇄
          </button>
          <button
            onClick={async () => {
              const name = await askText("추가할 학생 이름 또는 번호");
              if (name) send("newStudent", { name });
            }}
          >
            학생 추가
          </button>
          <button onClick={() => send("archive")}>
            {r.archived ? "보관 해제" : "학급 보관"}
          </button>
        </div>
        <Field label="학생 입장 종료일">
          <input
            type="date"
            value={r.expires}
            onChange={(e) => send("expires", { value: e.target.value })}
          />
        </Field>
        <p>
          개인 입장번호는 학생 본인에게만 전달하세요. 이름을 바꿔 전입생에게
          기존 학생의 기록을 넘기지 마세요.
        </p>
        {r.roster.map((s) => (
          <div className="between item" key={s.id}>
            <b>
              {s.name} · {reveal === s.id ? s.pin : "••••••••"}
              <button
                className="bare"
                onClick={() => see(reveal === s.id ? "" : s.id)}
              >
                {reveal === s.id ? "숨기기" : "번호 확인"}
              </button>
            </b>
            <div className="row">
              <button
                onClick={async () => {
                  const name = await askText("이름 또는 번호", s.name);
                  if (name) send("roster", { op: "rename", sid: s.id, name });
                }}
              >
                수정
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={s.consent === true}
                  onChange={(e) =>
                    send("consent", { sid: s.id, value: e.target.checked })
                  }
                />
                작품집 수록 동의 확인
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={!!s.editor}
                  onChange={(e) =>
                    send("editor", { sid: s.id, value: e.target.checked })
                  }
                />
                문학관 편집위원
              </label>
              <button
                onClick={() => send("roster", { op: "reset", sid: s.id })}
              >
                재발급
              </button>
              <button
                onClick={() => send("roster", { op: "absent", sid: s.id })}
              >
                {s.absent ? "복귀" : "결석 처리"}
              </button>
            </div>
          </div>
        ))}
        <div className="row">
          <button
            onClick={async () => {
              if (
                (await askFirst("현재 학급 자료로 이전 백업을 교체합니다.")) &&
                (await send("backup"))
              )
                await inform("이 학급의 복원 지점을 저장했습니다.");
            }}
          >
            학급 백업
          </button>
          <button
            onClick={() => {
              const el = document.querySelector("#recover4");
              if (el) {
                const section = el.closest("details");
                if (section) section.open = true;
                el.scrollIntoView({ block: "center" });
              }
            }}
          >
            백업 복원 미리보기
          </button>
        </div>
        <button
          className="danger"
          onClick={async () => {
            if (
              (await askText(
                "작품, 심사평과 학급을 영구 삭제합니다. 참가 코드를 입력하세요.",
              )) === r.code
            )
              send("delete");
          }}
        >
          학급 영구 삭제
        </button>
      </div>
    </>
  );
}
function Editor({ tab }: { tab: string }) {
  const { c, r, send, msg, go } = useApp();
  const [pace, setPace] = state(0);
  const observed = r.contests
    .flatMap((x) =>
      x.reviews
        .filter(
          (v) =>
            v.by !== "teacher" &&
            !v.invalid &&
            v.seconds &&
            v.seconds > 5 &&
            v.seconds <= 900,
        )
        .map((v) => v.seconds!),
    )
    .sort((a, b) => a - b);
  const median = Math.round(observed[Math.floor(observed.length / 2)] || 0);
  const [clockMode, setClock] = state("elapsed"),
    [until, setUntil] = state("");
  const timed = (n: number, kind: number) => {
    const options = { ...preset(kind), ...timedLesson(r.grade, n, kind) };
    const advice = recommend(options, r, pace);
    return {
      ...timedLesson(r.grade, n, kind),
      count: Math.max(1, advice.count),
      format:
        advice.count === 5
          ? "기본 심사"
          : advice.count === 10
            ? "집중 심사"
            : "직접 설정",
    };
  };
  const saveKey = "setup5:" + r.code;
  const restored = useRef<any>(null);
  const [o, put] = state<Options>(() => {
    if (tab !== "create")
      return { ...c, name: c.name + (tab === "copy" ? " 사본" : "") };
    try {
      const draft = JSON.parse(sessionStorage.getItem(saveKey) || "null");
      if (
        draft?.o &&
        draft.owner === r.owner &&
        Array.isArray(draft.o.prompts)
      ) {
        restored.current = draft;
        return draft.o;
      }
    } catch {}
    return {
      ...preset(),
      ...timed(40, 0),
      prompts: preset().prompts.slice(0, 3),
      purpose: "대회",
    };
  });
  const [simple, mode] = state(
      tab === "create" ? restored.current?.simple || "quick" : "detail",
    ),
    [step, setStep] = state(restored.current?.step || 0),
    [waiting, setWait] = state(false);
  const safeOptions = (x: Options) =>
    Object.fromEntries(
      [
        ...Object.keys(preset()),
        "guide",
        "purpose",
        "planMinutes",
        "term",
        "reflectionRequired",
        "requiredAnswers",
        "requireImprove",
        "requireQuote",
        "support",
        "minNotes",
        "tieRule",
        "qualWeight",
      ].map((k) => [k, x[k]]),
    ) as Options;
  effect(() => {
    if (tab !== "create") return;
    try {
      sessionStorage.setItem(
        saveKey,
        JSON.stringify({ o: safeOptions(o), owner: r.owner, simple, step }),
      );
    } catch {}
  }, [o, simple, step, tab, saveKey]);
  function openSeries() {
    mode("detail");
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLDetailsElement>(".coursePicker");
      if (!el) return;
      el.open = true;
      el.scrollIntoView({ block: "start" });
    });
  }
  const more = () => {
    mode("detail");
    window.scrollTo(0, 0);
  };
  const prior = () => {
    const x = r.contests[0];
    if (!x) return;
    put({
      ...safeOptions(x),
      start: "",
      name: (x.name + " 사본").slice(0, 120),
    });
    more();
    msg("지난 수업의 설정을 가져왔습니다. 시간과 글감을 확인하세요.");
  };

  const rec = recommend(o, r, pace);
  const patch = (p: Partial<Options>) => put((v) => ({ ...v, ...p }));
  const [filter, filterBy] = state("전체"),
    [search, find] = state(""),
    [show, preview] = state(false);
  const filtered = prompts.filter(
    (p) =>
      (filter === "전체" ||
        p.topic === filter ||
        (filter === "찜" && r.favorites.includes(p.text))) &&
      Object.values(p).join(" ").includes(search),
  );
  const numerical = (label, key, max = 100) => (
    <Field label={label}>
      <Num value={o[key]} set={(v) => patch({ [key]: v })} max={max} />
    </Field>
  );
  const submit = async (startNow = false) => {
    if (waiting) return false;
    if (!o.name.trim() || !o.prompts.some((p) => p.trim())) {
      msg("수업 이름과 글감을 확인하세요.");
      return false;
    }
    setWait(true);
    try {
      const result = await send(tab === "settings" ? "settings" : "create", {
        startNow: startNow === true,
        clockMode,
        until: until ? new Date(until).toISOString() : "",
        options: {
          ...safeOptions(o),
          start: startNow ? "" : o.start,
          prompts: o.prompts.map((p) => p.trim()).filter(Boolean),
        },
      });
      if (result) {
        if (tab === "create")
          try {
            sessionStorage.removeItem(saveKey);
          } catch {}
        if (tab === "settings") go("manage");
      }
      return !!result;
    } finally {
      setWait(false);
    }
  };
  if (simple === "quick")
    return (
      <QuickStart
        {...{ r, o, put, openSeries, saveKey, step, setStep }}
        advanced={more}
        launch={submit}
        selectPrevious={prior}
      />
    );
  return (
    <>
      {tab === "create" && (
        <div className="row">
          <button
            onClick={() => {
              mode("quick");
              window.scrollTo(0, 0);
            }}
          >
            간편 개설로
          </button>
          <small>상세 설정 · 이 탭에 자동 저장</small>
        </div>
      )}
      <h2>{tab === "settings" ? "대회 설정" : "새로운 글쓰기 대회"}</h2>
      <LessonTools {...{ r, o, put }} />
      <div className="split">
        <section className="panel stack">
          {tab === "settings" && c?.stage === 1 && (
            <div className="hint stack">
              <b>
                진행 중인 타이머 · <Timer c={c} />
              </b>
              <label>
                시간 변경 시{" "}
                <select
                  value={clockMode}
                  onChange={(e) => setClock(e.target.value)}
                >
                  {[
                    ["elapsed", "사용한 시간 빼기"],
                    ["restart", "지금부터 새 시간 적용"],
                    ["keep", "현재 타이머 유지"],
                    ["until", "마감 시각 지정"],
                  ].map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              {clockMode === "until" ? (
                <input
                  type="datetime-local"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              ) : (
                <small>
                  글쓰기 {o.minutes}분 ·{" "}
                  {clockMode === "restart"
                    ? "지금부터 다시 시작"
                    : c.end
                      ? "진행 중"
                      : "일시 정지 유지"}
                </small>
              )}
            </div>
          )}
          {tab === "create" && <CoursePicker use={put} />}
          <h3>01　대회 양식</h3>
          <div className="hint stack">
            <b>{r.grade}학년 · 수업 시간으로 시작</b>
            <div className="row">
              {durations.map(([n]) => (
                <button
                  key={n}
                  className={o.planMinutes === n ? "dark" : ""}
                  onClick={() =>
                    patch({
                      ...timed(n, o.kind),
                      purpose: "대회",
                    })
                  }
                >
                  {n}분
                </button>
              ))}
              <button onClick={() => patch({ planMinutes: 0 })}>
                직접 설정
              </button>
            </div>
            {o.planMinutes ? (
              durations
                .filter((x) => x[0] === o.planMinutes)
                .map(([n, w, p, g]) => (
                  <small key={n}>
                    추천 배분 · 글쓰기 {w}분 / 읽기 {p}분 / 정리 {g}분 · 아래
                    값을 바꿀 수 있어요.
                  </small>
                ))
            ) : (
              <small>
                기존 대회 양식은 80분 글쓰기와 전원 심사로 시작합니다.
              </small>
            )}
            {o.planMinutes && o.planMinutes > 0 ? (
              <div className="item stack">
                <label>
                  우리 반 실제 읽기·평가 시간 (편당 초, 0은 자동 추정)
                  <input
                    type="number"
                    min={0}
                    max={3600}
                    value={pace}
                    onChange={(e) => setPace(Math.max(0, +e.target.value))}
                  />
                </label>
                {median > 0 && (
                  <button onClick={() => setPace(median)}>
                    이전 심사 {observed.length}건의 중앙값 {median}초 불러오기
                  </button>
                )}
                <small>
                  {r.grade}학년 · {o.words}자 · 편당 {rec.pace}초 · 심사{" "}
                  {rec.reading}분
                </small>
                <button
                  onClick={() =>
                    patch({
                      self: false,
                      judging: rec.count ? judging[2] : judging[4],
                      count: rec.count || 1,
                      format: "직접 설정",
                      method: "비율 합산",
                      weight: rec.count ? 70 : 0,
                    })
                  }
                >
                  {rec.count
                    ? "추천 심사량 " + rec.count + "편 적용"
                    : "교사 심사만 적용"}
                </button>
              </div>
            ) : null}
            <button
              onClick={() =>
                patch({
                  planMinutes: 0,
                  self: true,
                  judging: judging[0],
                  format: "전원 심사",
                  minutes: 80,
                })
              }
            >
              장기 대회 · 전원 심사
            </button>
            <Field label="운영 방식">
              <Select
                items={["대회", "감상 나눔", "성장"]}
                value={o.purpose || "대회"}
                set={(purpose) =>
                  patch({
                    purpose,
                    ...formatOptions(
                      purpose === "대회" ? "기본 심사" : "감상 중심",
                    ),
                    reflectionRequired: purpose === "성장",
                    requiredAnswers: [],
                  })
                }
              />
            </Field>
            {o.purpose === "성장" && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={!friendly(o)}
                    onChange={(e) =>
                      patch(
                        formatOptions(
                          e.target.checked ? "기본 심사" : "감상 중심",
                        ),
                      )
                    }
                  />
                  개인 점수 기록
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!o.reflectionRequired}
                    onChange={(e) =>
                      patch({
                        reflectionRequired: e.target.checked,
                        requiredAnswers: e.target.checked
                          ? o.requiredAnswers
                          : [],
                      })
                    }
                  />
                  보관 전 고쳐쓰기 필수
                </label>
                {o.reflectionRequired && (
                  <details>
                    <summary>필수 질문 선택 · 기본은 하나 이상</summary>
                    {questions.map((q, i) => (
                      <label key={q} className="row">
                        <input
                          type="checkbox"
                          checked={o.requiredAnswers?.includes(i) || false}
                          onChange={(e) =>
                            patch({
                              requiredAnswers: e.target.checked
                                ? [...(o.requiredAnswers || []), i]
                                : o.requiredAnswers?.filter((k) => k !== i),
                            })
                          }
                        />
                        {i + 1}. {q}
                      </label>
                    ))}
                  </details>
                )}
              </>
            )}
            {o.purpose && o.purpose !== "대회" && (
              <small>
                순위와 시상 없이 피드백을 나누고 고쳐 씁니다.{" "}
                {friendly(o)
                  ? "점수 입력도 생략합니다."
                  : "교사 채점 후 본인에게만 점수를 보여 줍니다."}
              </small>
            )}
            <Field label="학년도와 학기">
              <input
                value={o.term ?? ""}
                maxLength={30}
                placeholder="예) 2027학년도 1학기"
                onChange={(e) => patch({ term: e.target.value })}
              />
            </Field>
            <Field label="학생 글쓰기 도움">
              <select
                value={o.support ?? 4}
                onChange={(e) => patch({ support: +e.target.value })}
              >
                {[
                  "끄기",
                  "글감 찾기까지",
                  "첫 문장까지",
                  "내용 늘리기까지",
                  "스스로 점검까지",
                ].map((l, i) => (
                  <option key={i} value={i}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="cols">
            {titles.map((name, i) => (
              <button
                className={o.kind === i ? "primary" : ""}
                key={name}
                onClick={() =>
                  put({
                    ...preset(i),
                    ...(o.planMinutes ? timed(o.planMinutes, i) : {}),
                    ...(o.purpose && o.purpose !== "대회"
                      ? {
                          ...formatOptions(
                            friendly(o) ? "감상 중심" : "기본 심사",
                          ),
                          purpose: o.purpose,
                          reflectionRequired: o.reflectionRequired,
                        }
                      : {}),
                    term: o.term,
                    support: o.support,
                  })
                }
              >
                {name}
              </button>
            ))}
          </div>
          <details>
            <summary>내 양식 · 공유 파일 불러오기</summary>
            {r.templates.map((p, i) => (
              <button key={i} onClick={() => put(p)}>
                {p.name}
              </button>
            ))}
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                try {
                  const v = JSON.parse(await e.target.files![0].text());
                  const d = await send("template", { options: v });
                  if (d) put(d.room.templates[0]);
                } catch {
                  msg("양식 파일을 확인해 주세요.");
                }
              }}
            />
          </details>
          <Field label="대회 이름">
            <input
              value={o.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </Field>
          <label>
            <input
              type="checkbox"
              checked={!!o.blend}
              onChange={(e) => patch({ blend: e.target.checked })}
            />{" "}
            글감 두 가지 섞어 쓰기 허용
          </label>
          <Field label="작성 방법">
            <Select
              value={o.mode}
              set={(v) => patch({ mode: v })}
              items={modes}
            />
          </Field>
          <div className="cols">
            {numerical("제한 시간 (분)", "minutes", 360)}
            {numerical("글감별 정원 (0은 무제한)", "limit", 50)}
            {numerical("최소 글자 수", "words", 10000)}
            {numerical("최소 문장 수", "sentences", 500)}
          </div>
          <Field label="작가에게 전할 미션">
            <textarea
              rows={2}
              value={o.rule}
              onChange={(e) => patch({ rule: e.target.value })}
            />
          </Field>
          <Field label="예약 시간 (선택)">
            <input
              type="datetime-local"
              value={
                o.start
                  ? new Date(
                      new Date(o.start).getTime() -
                        new Date().getTimezoneOffset() * 60000,
                    )
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
              onChange={(e) =>
                patch({
                  start: e.target.value
                    ? new Date(e.target.value).toISOString()
                    : "",
                })
              }
            />
          </Field>
          <h3>02　글감 {o.prompts.filter(Boolean).length}개</h3>
          <Field label="한 줄에 한 가지씩 수정하거나 추가하세요.">
            <textarea
              rows={7}
              value={o.prompts.join("\n")}
              onChange={(e) => patch({ prompts: e.target.value.split("\n") })}
            />
          </Field>
          <details>
            <summary>글감 보관함 · 500개</summary>
            <input
              placeholder="낱말, 학년, 교과 검색"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <Select
              value={filter}
              set={filterBy}
              items={["전체", "찜", ...topics]}
            />
            <button
              onClick={() => {
                const a = filtered.filter(
                  (p) =>
                    !o.prompts.includes(p.text) &&
                    !r.contests.some((v) => v.prompts.includes(p.text)),
                );
                if (a.length)
                  patch({
                    prompts: [
                      ...o.prompts,
                      a[Math.floor(Math.random() * a.length)].text,
                    ],
                  });
                else msg("남은 글감이 없습니다.");
              }}
            >
              <Shuffle size={16} />
              쓰지 않은 글감 추천
            </button>
            <div className="scroll">
              {filtered.map((p) => (
                <div className="row item" key={p.text}>
                  <button
                    aria-label="찜"
                    onClick={() => send("favorite", { value: p.text })}
                  >
                    {r.favorites.includes(p.text) ? "★" : "☆"}
                  </button>
                  <button
                    className="grow text"
                    disabled={o.prompts.includes(p.text)}
                    onClick={() => patch({ prompts: [...o.prompts, p.text] })}
                  >
                    {p.text}
                    <small>
                      {p.topic} · {p.grade}학년 · {p.level} · {p.subject}
                    </small>
                  </button>
                </div>
              ))}
            </div>
          </details>
        </section>
        <section className="panel stack">
          <h3>03　심사 방식</h3>
          {(!o.purpose || o.purpose === "대회") && (
            <Field label="수업 모드">
              <Select
                items={formats}
                value={o.format || formats[0]}
                set={(f) => patch({ ...formatOptions(f), qualWeight: 100 })}
              />
            </Field>
          )}
          <Estimate o={o} r={r} pace={rec.pace} />
          {o.format === "예선·결선" && (
            <div className="hint stack">
              <Field label="예선 친구 점수 비중 (%) · 기본 100">
                <Num
                  value={o.qualWeight ?? 100}
                  set={(v) => patch({ qualWeight: v })}
                />
              </Field>
              <small>
                교사 점수가 포함되면 전체 채점 후 결선으로 넘어갑니다. 아래
                비중은 결선용입니다.
              </small>
              <Field label="예선 동점 처리">
                <Select
                  items={["공동 진출", "교사 선택"]}
                  value={o.tieRule || "공동 진출"}
                  set={(v) => patch({ tieRule: v })}
                />
              </Field>
            </div>
          )}
          <Field label="친구 평 최소 공개 건수 (0은 끄기)">
            <Num
              value={o.minNotes ?? 1}
              max={10}
              set={(v) => patch({ minNotes: v })}
            />
          </Field>
          <Field label="시간과 분량">
            <Select
              value={o.policy || "자율형"}
              items={["자율형", "권장형", "엄격형"]}
              set={(v) => patch({ policy: v })}
            />
          </Field>
          <small>
            자율형은 안내만, 권장형은 제출 전 확인, 엄격형은 시간과 분량을
            지켜야 제출할 수 있어요. 종이나 사진만 낸 작품의 분량은 직접
            확인하세요.
          </small>
          <label>
            <input
              type="checkbox"
              checked={!!o.approveNotes}
              onChange={(e) => patch({ approveNotes: e.target.checked })}
            />
            선생님이 승인한 한 줄 평만 공개
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!o.requireQuote}
              onChange={(e) => patch({ requireQuote: e.target.checked })}
            />
            근거 문장 필수 · 글자가 있는 원고만
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!o.requireImprove}
              onChange={(e) => patch({ requireImprove: e.target.checked })}
            />
            개선할 점 필수
          </label>
          {numerical(
            "학급 공동 목표 · 완료할 심사 수 (0은 사용 안 함)",
            "goal",
            2500,
          )}
          {(!o.purpose || o.purpose === "대회") && o.format !== "예선·결선" && (
            <Select
              value={o.judging}
              set={(v) => patch({ judging: v, format: "직접 설정" })}
              items={judging}
            />
          )}
          {o.judging === judging[2] &&
            numerical("학생당 심사할 친구 작품 수", "count", 49)}
          {o.judging === judging[3] && (
            <div className="row">
              {r.roster.map((s) => (
                <button
                  key={s.id}
                  className={o.judges.includes(s.id) ? "primary" : ""}
                  onClick={() =>
                    patch({
                      judges: o.judges.includes(s.id)
                        ? o.judges.filter((x) => x !== s.id)
                        : [...o.judges, s.id],
                    })
                  }
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
          {(!o.purpose || o.purpose === "대회") &&
            o.format !== "예선·결선" &&
            o.format !== "감상 중심" && (
              <Field label="점수 계산">
                <Select
                  value={o.method}
                  items={methods}
                  set={(v) => patch({ method: v })}
                />
              </Field>
            )}
          {friendly(o) ? (
            <p>친구에게 한 줄 평만 전해요.</p>
          ) : o.format === "감상 중심" ? (
            <p>학생은 한 줄 평만 쓰고 교사가 채점합니다.</p>
          ) : o.method === methods[1] ? (
            <p>친구 점수 합계 + 교사 200점 (혼합 심사)</p>
          ) : (
            ![judging[1], judging[4]].includes(o.judging) &&
            numerical(
              "학생 비중 (%) · 교사 " + (100 - o.weight) + "%",
              "weight",
            )
          )}
          <label>
            <input
              type="checkbox"
              disabled={
                o.format === "예선·결선" ||
                (!!o.purpose && o.purpose !== "대회")
              }
              checked={o.self}
              onChange={(e) => patch({ self: e.target.checked })}
            />{" "}
            내 글도 심사하기 (합산 제외)
          </label>
          <label>
            <input
              type="checkbox"
              checked={o.anonymous}
              onChange={(e) => patch({ anonymous: e.target.checked })}
            />{" "}
            심사 중 필명 숨기기
          </label>
          <h3>04　평가 기준</h3>
          <small>항목 · 만점 · 교사만 채점할 항목 선택</small>
          {o.rubric.map((row, i) => {
            function fix(p) {
              patch({
                rubric: o.rubric.map((x, j) => (i === j ? { ...x, ...p } : x)),
              });
            }
            return (
              <div className="criteria" key={i}>
                <input
                  aria-label="평가 기준"
                  value={row.label}
                  onChange={(e) => fix({ label: e.target.value })}
                />
                <Num value={row.max} set={(x) => fix({ max: x })} max={200} />
                <input
                  type="checkbox"
                  aria-label="교사만"
                  checked={!!row.teacher}
                  onChange={(e) => fix({ teacher: e.target.checked })}
                />
                <button
                  aria-label="삭제"
                  onClick={() =>
                    patch({ rubric: o.rubric.filter((x) => x !== row) })
                  }
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
          <button
            onClick={() =>
              patch({ rubric: [...o.rubric, { label: "새 기준", max: 10 }] })
            }
          >
            + 항목 추가
          </button>
          <b>
            학생 {maximum(o)}점 · 교사 {maximum(o, true)}점 만점
          </b>
          <div className="cols">
            {numerical("가산점 상한", "bonus")}
            {numerical("수상 보상 (" + r.unit + ")", "reward", 100000)}
          </div>
          <div className="row">
            <button
              onClick={async () => {
                if (await send("template", { options: o }))
                  msg("내 양식에 저장했습니다.");
              }}
            >
              내 양식 저장
            </button>
            <button
              onClick={() => {
                const safe = {};
                Object.keys(preset()).forEach((k) => (safe[k] = o[k]));
                safe["judges"] = [];
                download("글쓰기 대회 양식.json", JSON.stringify(safe));
              }}
            >
              공유 양식 받기
            </button>
          </div>
          <button onClick={() => preview(!show)}>학생 화면 미리보기</button>
          {show && (
            <div className="paper">
              <p>{lessons[o.kind].join(" · ")}</p>
              <h3>{o.name}</h3>
              <p>{o.rule}</p>
              {o.prompts.map((p, i) => (
                <p key={i}>
                  {i + 1}. {p}
                </p>
              ))}
            </div>
          )}
          <button
            className="primary"
            disabled={waiting}
            onClick={() => submit()}
          >
            {tab === "settings" ? "수정 저장" : "대회 개최"}{" "}
            <ArrowRight size={17} />
          </button>
        </section>
      </div>
    </>
  );
}

const numberOf = (w: Work) => "작품 " + w.id.slice(-5).toUpperCase();
function Manage() {
  const { r, c, send, go, msg, pane, selectPane } = useApp(),
    n = c.stage;
  const pending = c.works.filter((w) => w.submitted && !w.approved);
  const assigned = Object.values(c.tasks).flat().length,
    done = c.reviews.filter((v) => v.by !== "teacher" && !v.invalid).length;
  const [simple, simplify] = state(false);
  effect(() => {
    if (!simple && sessionStorage.getItem("screenSafe") === "yes")
      selectPane("overview");
  }, [simple]);
  const ranks = grade(c);
  const [picks, selectPicks] = state<string[]>([]);
  const gate = checkStage(c);
  const qualifying = n === 2 && c.format === "예선·결선" && !c.finalists;
  const final = qualifying ? qualify(c) : null;
  const tied =
    !!final && c.tieRule === "교사 선택" && final.selected.length > final.n;
  const noPrize = !!c.purpose && c.purpose !== "대회";
  const publishing =
    n === 4 || (n === 2 && friendly(c)) || (n === 3 && noPrize);
  const jump = (q: string) => {
    const target = document.querySelector(q);
    if (!target) return;
    const p = target.closest<HTMLElement>("[data-pane]")?.dataset.pane;
    if (p) selectPane(p);
    if (target instanceof HTMLDetailsElement) target.open = true;
    requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  };
  async function nextStage() {
    if (n === 1 && pending.length) {
      msg("승인 대기 작품을 먼저 확인하세요.");
      jump(".worksHeading");
      return;
    }
    if (
      n === 1 &&
      r.roster.some(
        (s) =>
          !s.absent && !c.works.some((w) => w.author === s.id && w.submitted),
      ) &&
      !(await askFirst("미제출 학생은 심사에서 제외됩니다. 계속할까요?"))
    )
      return;
    if (n === 2 && gate.missing.length) {
      msg("미완료 심사를 확인하세요.");
      jump(".missingList");
      return;
    }
    if (publishing && gate.need.length) {
      msg("승인 대기 또는 신고된 평을 먼저 확인하세요.");
      jump(".audit");
      return;
    }
    if (
      publishing &&
      gate.gaps.length &&
      !(await askFirst(
        "공개할 친구 평이 부족한 작품이 " +
          gate.gaps.length +
          "편입니다. 그대로 진행할까요?",
      ))
    )
      return;
    if (
      n === 4 &&
      !(await askFirst(
        c.guide?.score && c.guide.score !== "공개"
          ? "심사평을 공개할까요? 점수와 수상 결과는 설정한 범위에서만 표시됩니다."
          : "작가에게 점수와 상을 공개할까요?",
      ))
    )
      return;
    const allowMixed = n === 3 && fairness(c).mixed;
    if (
      allowMixed &&
      !(await askFirst(
        "참여 인원이 달라 원본 합산에서 실제 반영 비율이 다릅니다. 고정 비율로 바꾸지 않고 확정할까요?",
      ))
    )
      return;
    send("next", {
      stage: n,
      allowMixed,
      allowGaps: publishing && !!gate.gaps.length,
    });
  }
  const current =
    pane === "help" ||
    (pane === "audit" && n < 2) ||
    (pane === "results" && n < 3)
      ? "overview"
      : pane;
  const nav = [
    ["overview", "수업 현황"],
    ["works", "작품 " + (pending.length ? "· " + pending.length : "")],
    ...(n >= 2
      ? [["audit", "심사 " + (gate.need.length ? "· " + gate.need.length : "")]]
      : []),
    ...(n >= 3 ? [["results", "결과·시상"]] : []),
    ["publish", "인쇄·작품집"],
    ["settings", "설정·기록"],
  ];
  function show(p: string) {
    selectPane(p);
    requestAnimationFrame(() =>
      document.querySelector(".manage5")?.scrollIntoView({ block: "start" }),
    );
  }

  if (c.stored)
    return (
      <section className="panel">
        <h2>{c.name} · 보관함</h2>
        <p>작품과 심사를 다시 확인하려면 보관을 해제하세요.</p>
        <button onClick={() => send("storeContest")}>보관 해제</button>
      </section>
    );

  return (
    <>
      {simple ? (
        <Teaching
          next={
            qualifying
              ? async () => {
                  if (
                    await askFirst(
                      "결선 선정은 상세 관리에서 진행합니다. 화면 공유를 중지했나요?",
                    )
                  ) {
                    sessionStorage.setItem("screenSafe", "no");
                    simplify(false);
                  }
                }
              : nextStage
          }
          close={() => simplify(false)}
        />
      ) : (
        <>
          <div className="between">
            <h2>{c.name}</h2>
            <div className="row">
              <button
                className="primary"
                onClick={() => {
                  msg("");
                  selectPane("overview");
                  simplify(true);
                  window.scrollTo(0, 0);
                }}
              >
                수업 진행 모드
              </button>
              <button onClick={() => jump(".live")}>현황판</button>
              <button onClick={() => send("read")}>새로고침</button>
              <button className="dark" onClick={() => go("board")}>
                <Maximize size={17} />
                전자칠판
              </button>
            </div>
          </div>
          <div className="steps">
            {(friendly(c)
              ? [0, 1, 2, 6]
              : noPrize
                ? [0, 1, 2, 3, 6]
                : [0, 1, 2, 3, 4, 5, 6]
            ).map((i, order) => (
              <span className={i === n ? "active" : ""} key={i}>
                {order + 1} {i === 2 && friendly(c) ? "감상 나눔" : stages[i]}
              </span>
            ))}
          </div>
          <div
            className="pills5 manage5"
            role="navigation"
            aria-label="수업 관리"
          >
            {nav.map(([p, text]) => (
              <button
                key={p}
                aria-pressed={current === p}
                onClick={() => show(p)}
              >
                {text}
              </button>
            ))}
          </div>
          <div
            data-pane="overview"
            hidden={current !== "overview"}
            className="stack"
          >
            <div className="panel stack">
              <div className="between">
                <h3>
                  {stages[n]}
                  {n === 1 && <Timer c={c} />}
                </h3>
                <div className="row">
                  {n > 0 && (
                    <button
                      onClick={async () => {
                        if (
                          await askFirst(
                            n === 2
                              ? "기존 심사를 보존하고 글쓰기로 돌아갈까요?"
                              : n === 4
                                ? "결과와 시상 내역을 초기화할까요?"
                                : "이전 단계로 돌아갈까요?",
                          )
                        )
                          send("back", { stage: n });
                      }}
                    >
                      이전 단계
                    </button>
                  )}
                  {n < 6 && !qualifying && (
                    <button
                      className="primary"
                      disabled={c.suspended}
                      onClick={nextStage}
                    >
                      {publishing && noPrize
                        ? "피드백 공개 · 되돌아보기"
                        : [
                            "글쓰기 시작",
                            "상호 심사 시작",
                            "교사 심사로",
                            "결과 확정",
                            "시상식 공개",
                            "되돌아보기 시작",
                          ][n]}{" "}
                      <ArrowRight size={17} />
                    </button>
                  )}
                </div>
              </div>
              <div className="row">
                {!c.stored && (
                  <button onClick={() => send("suspend")}>
                    {c.suspended ? "수업 재개" : "수업 중단"}
                  </button>
                )}
                {c.canUndo && (
                  <details>
                    <summary>자동 백업 복원 · {c.points?.length}개</summary>
                    {c.points?.map((at, index) => (
                      <button
                        key={index}
                        onClick={async () => {
                          if (
                            await askFirst(
                              "선택한 시점 이후의 내용을 교체할까요?",
                            )
                          )
                            send("undo", { index });
                        }}
                      >
                        {new Date(at).toLocaleString("ko")}
                      </button>
                    ))}
                  </details>
                )}
                {!c.stored && (
                  <>
                    <ResultsControl {...{ send, c }} />
                    <TeamPanel key={c.id} {...{ r, c, send }} />
                  </>
                )}
                {n >= 1 && !c.stored && <ClassControls c={c} send={send} />}
                {n === 2 && (
                  <button
                    onClick={async () => {
                      const next = balanced(c, r);
                      const changes = r.roster
                        .map(
                          (s) =>
                            [
                              s.name,
                              c.tasks[s.id] || [],
                              next[s.id] || [],
                            ] as const,
                        )
                        .filter(([, a, b]) => a.join() !== b.join())
                        .map(
                          ([name, a, b]) =>
                            name + " " + a.length + "편 → " + b.length + "편",
                        );
                      if (!changes.length)
                        return msg("현재 배정이 균형을 이루고 있습니다.");
                      if (
                        await askFirst(
                          "완료한 심사를 보존합니다. 다음과 같이 바꿀까요?\n" +
                            changes.join("\n"),
                        )
                      )
                        send("rebalance");
                    }}
                  >
                    미완료 일괄 재배정
                  </button>
                )}
                {final && (
                  <details className="hint">
                    <summary>
                      결선 진출 미리 보기 · {final.selected.length}편
                      {tied ? " 중 " + final.n + "편 선택" : ""}
                    </summary>
                    {final.results.map((x) => (
                      <label key={x.work} className="item">
                        <input
                          type="checkbox"
                          checked={
                            tied
                              ? picks.includes(x.work)
                              : final.selected.includes(x.work)
                          }
                          disabled={!tied || !final.selected.includes(x.work)}
                          onChange={(e) =>
                            selectPicks(
                              e.target.checked
                                ? [...picks, x.work]
                                : picks.filter((k) => k !== x.work),
                            )
                          }
                        />
                        {c.works.find((w) => w.id === x.work)?.title} ·{" "}
                        {x.percent}점 {x.missing ? "(채점 중)" : ""}
                      </label>
                    ))}
                    <button
                      className="gold"
                      onClick={() => send("finalRound", { picks })}
                    >
                      결선 시작
                    </button>
                  </details>
                )}
                {c.finalists && <b>결선 {c.finalists.length}작품</b>}
              </div>
              {n > 0 && n < 5 && (
                <section className="checkpoint">
                  <div className="between">
                    <b>다음 단계 점검</b>
                    <small>{c.term}</small>
                  </div>
                  <div className="row">
                    <button onClick={() => jump(".live")}>
                      미제출{" "}
                      {
                        r.roster.filter(
                          (s) =>
                            !s.absent &&
                            !c.works.some(
                              (w) => w.author === s.id && w.submitted,
                            ),
                        ).length
                      }
                      명
                    </button>
                    <button onClick={() => jump(".worksHeading")}>
                      승인 대기 {pending.length}편
                    </button>
                    {n >= 2 && (
                      <>
                        <button onClick={() => jump(".missingList")}>
                          미완료 심사 {gate.missing.length}건
                        </button>
                        <button onClick={() => jump(".audit")}>
                          미검토 평 {gate.need.length}건
                        </button>
                        <button onClick={() => jump(".audit")}>
                          공개 평 부족 {gate.gaps.length}편
                        </button>
                      </>
                    )}
                  </div>
                  {n === 2 && !!gate.missing.length && (
                    <small>
                      심사를 끝내거나 해당 학생의 미완료 항목을 확인해 주세요.
                    </small>
                  )}
                  {n === 3 && !!sum(ranks.map((x) => x.missing)) && (
                    <p>남은 평가 {sum(ranks.map((x) => x.missing))}건</p>
                  )}
                </section>
              )}
              <div className="stats">
                {[
                  [
                    "작품 제출",
                    c.works.filter((w) => w.submitted).length +
                      " / " +
                      r.roster.filter((s) => !s.absent).length,
                  ],
                  ["심사 진행", done + " / " + assigned],
                  [
                    "교사 심사",
                    c.reviews.filter((v) => v.by === "teacher").length + "편",
                  ],
                  [
                    "확인할 한 줄 평",
                    allNotes(c).filter(
                      (v) =>
                        v.by !== "teacher" &&
                        (v.report ||
                          (!v.locked &&
                            (v.flag || (c.approveNotes && !v.approved)))),
                    ).length + "건",
                  ],
                ].map(([x, v]) => (
                  <div key={x}>
                    <small>{x}</small>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
            <Deadline c={c} />
            {n >= 5 && (
              <FinishPanel r={r} c={c} send={send} go={go} jump={jump} />
            )}
          </div>
          <div
            data-pane="settings"
            hidden={current !== "settings"}
            className="panel stack"
          >
            <h3>수업 설정과 기록</h3>
            {n >= 2 && (
              <small>심사 이후에는 대회 설정을 변경할 수 없습니다.</small>
            )}
            <div className="row">
              {n < 2 && (
                <button onClick={() => go("settings")}>
                  <Settings size={17} />
                  대회 설정
                </button>
              )}
            </div>
            <details>
              <summary>운영 기록</summary>
              {c.log.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </details>
          </div>
          <div
            data-pane="publish"
            hidden={current !== "publish"}
            className="panel stack"
          >
            <h3>수업 자료와 작품집</h3>
            <div className="row">
              <button onClick={() => go("museum")}>우리 반 문학관</button>
              {n < 5 && (
                <small>결과를 공개한 뒤 작품집을 만들 수 있습니다.</small>
              )}
              <button
                onClick={() =>
                  printPages(c.name, [
                    [
                      c.name,
                      c.rule,
                      c.minutes +
                        "분 · " +
                        c.words +
                        "자 · " +
                        c.sentences +
                        "문장",
                      ...c.prompts.map((p, i) => i + 1 + ". " + p),
                      "평가 기준",
                      ...c.rubric.map((v) => v.label + " (" + v.max + "점)"),
                    ],
                    [
                      "작품 번호 __________________",
                      "제목 _____________________",
                      ...Array(20).fill(
                        "____________________________________________",
                      ),
                    ],
                  ])
                }
              >
                <Printer size={17} />
                안내문 · 활동지
              </button>
              {n >= 5 && (
                <button onClick={() => go("book")}>작품집 만들기</button>
              )}
            </div>
          </div>
          <div hidden={current !== "overview"} className="panel stack">
            <div className="row">
              {n === 1 && (
                <>
                  <button onClick={() => send("clock")}>
                    {c.end ? "잠시 멈춤" : "계속 쓰기"}
                  </button>
                  <button onClick={() => send("clock", { more: true })}>
                    +5분
                  </button>
                  {[modes[2], modes[3]].includes(c.mode) && (
                    <button
                      onClick={async () => {
                        if (
                          await askFirst(
                            "미등록 학생에게 익명 작품 번호를 발급할까요? 실제로 종이를 받은 뒤 회수로 변경하면 제출 처리됩니다.",
                          )
                        )
                          send("paper");
                      }}
                    >
                      종이 작품 일괄 등록
                    </button>
                  )}
                </>
              )}
              {!friendly(c) && [2, 3].includes(n) && (
                <button className="gold" onClick={() => go("judge")}>
                  교사 채점하기
                </button>
              )}
              {n >= 2 && !noPrize && (
                <button onClick={() => go("results")}>결과 분석 · 출력</button>
              )}
            </div>
            {n < 2 && (
              <details open={!n}>
                <summary>
                  {c.mode} · {c.judging} · {c.prompts.length}개 글감
                </summary>
                <p>
                  {c.rule}　
                  {c.start && "예약 " + new Date(c.start).toLocaleString("ko")}
                </p>
                {c.prompts.map((p) => (
                  <div className="between item" key={p}>
                    {p}
                    <b>
                      {
                        c.works.filter(
                          (w) => w.prompt === p || w.extraPrompt === p,
                        ).length
                      }
                      명
                    </b>
                  </div>
                ))}
              </details>
            )}
            {n === 4 && (
              <div className="hint">
                동점은 공동 순위로 계산했습니다. 아래 수상 내역을 검토한 뒤
                시상식을 공개하세요.
              </div>
            )}
          </div>
          <div data-pane="works" hidden={current !== "works"} className="stack">
            {n === 1 && [modes[2], modes[3]].includes(c.mode) && <PaperDesk />}
            {c.late?.some((sid) => lateOpen(c, sid)) && (
              <div className="hint">
                <b>추가 제출 대기 · 제출 확인 또는 취소 후 진행하세요.</b>
                {c.late
                  .filter((sid) => lateOpen(c, sid))
                  .map((sid) => (
                    <div key={sid}>
                      {r.roster.find((s) => s.id === sid)?.name} ·{" "}
                      {c.lateUntil?.[sid]
                        ? new Date(c.lateUntil[sid]).toLocaleTimeString("ko") +
                          "까지"
                        : "미지정"}{" "}
                      {c.works.some((w) => w.author === sid && w.submitted) ? (
                        "제출 확인"
                      ) : (
                        <button onClick={() => send("late", { sid })}>
                          허용 취소
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
          <div
            data-pane="results"
            hidden={current !== "results"}
            className="stack"
          >
            {!noPrize && (
              <div className="row">
                <button className="primary" onClick={() => go("results")}>
                  결과 분석 · 출력
                </button>
              </div>
            )}
            {!noPrize && (n === 4 || n === 6) && <AwardLab />}
            {!!c.finalists &&
              !c.qualifyingScores &&
              n >= 4 &&
              ranks.some(
                (x) =>
                  c.ranks.find((s) => s.work === x.work)?.percent !== x.percent,
              ) && (
                <div className="hint">
                  이전 예선 집계와 새 계산 결과가 달라요. 시상 내역은 별도로
                  확인하세요.
                  {ranks.map((x) => (
                    <p key={x.work}>
                      {c.works.find((w) => w.id === x.work)?.title} ·{" "}
                      {c.ranks.find((s) => s.work === x.work)?.percent}점 →{" "}
                      {x.percent}점
                    </p>
                  ))}
                  <button
                    onClick={async () => {
                      if (
                        await askFirst(
                          "자동 백업 후 점수와 순위를 다시 계산할까요? 시상 내역은 유지됩니다.",
                        )
                      )
                        send("regrade");
                    }}
                  >
                    예선 집계 정정
                  </button>
                </div>
              )}
            {!!c.qualifyingScores && (
              <details>
                <summary>예선과 결선 점수 비교</summary>
                <p>
                  예선은 친구 {c.qualWeight ?? 100}%와 교사{" "}
                  {100 - (c.qualWeight ?? 100)}%입니다. 결선에 진출한 작품만
                  새로 채점합니다.
                </p>
                {c.qualifyingScores.map((x) => (
                  <p key={x.work}>
                    {c.works.find((w) => w.id === x.work)?.title} · 예선{" "}
                    {x.percent}점 ·{" "}
                    {c.finalists?.includes(x.work)
                      ? "결선 " +
                        (ranks.find((y) => y.work === x.work)?.percent ?? 0) +
                        "점"
                      : "예선 유지"}
                  </p>
                ))}
              </details>
            )}
            {n >= 3 && <FairPanel c={c} r={r} send={send} />}
            {n >= 5 &&
              c.works.some(
                (w) => r.exhibits?.[w.id] && r.exhibits[w.id].stamp !== w.proof,
              ) && (
                <button className="hint" onClick={() => go("book")}>
                  새 전시 원고 검수 요청 · 작품집 열기
                </button>
              )}
          </div>
          <div
            data-pane="overview"
            hidden={current !== "overview"}
            className="stack"
          >
            <LivePanel />
            {c.featured && (
              <details className="panel">
                <summary>
                  함께 고쳐 쓴 문장 · {Object.keys(c.sharedEdits || {}).length}
                  명
                </summary>
                <p>{c.lesson}</p>
                {Object.entries(c.sharedEdits || {}).map(([sid, v]) => (
                  <div key={sid} className="item">
                    <b>{r.roster.find((x) => x.id === sid)?.name}</b>
                    <p>{v}</p>
                    <button onClick={() => send("chooseEdit", { sid })}>
                      이 문장 함께 보기
                    </button>
                  </div>
                ))}
                <button onClick={() => send("chooseEdit", { sid: "" })}>
                  문장 가리기
                </button>
              </details>
            )}
          </div>
          <div data-pane="audit" hidden={current !== "audit"} className="stack">
            {n >= 2 && <ReviewAudit />}
          </div>
          <div data-pane="works" hidden={current !== "works"}>
            <div className="between">
              <h2 className="worksHeading">작품 관리</h2>
              {[1, 2, 3].includes(n) && !!pending.length && (
                <button
                  onClick={async () => {
                    if (
                      await askFirst(
                        "작품에 이름이나 민감한 정보가 없는지 모두 확인했나요?",
                      )
                    )
                      send("approve", { all: true });
                  }}
                >
                  제출작 모두 승인
                </button>
              )}
            </div>
            <div className="panel">
              {!c.works.length && <p>아직 작성 중인 작품이 없습니다.</p>}
              {c.works.map((w) => (
                <div className="item" key={w.id}>
                  <div className="between">
                    <div>
                      <small>
                        {r.roster.find((s) => s.id === w.author)?.name} ·{" "}
                        {w.pen} · {numberOf(w)}
                      </small>
                      <b>{w.title || "작성 중"}</b>
                      {(w.picture ||
                        w.paper ||
                        w.title.startsWith("종이 작품")) && (
                        <select
                          aria-label={w.title + " 배부 상태"}
                          disabled={
                            n !== 1 ||
                            w.approved ||
                            (w.submitted && !w.body && !w.picture)
                          }
                          value={w.handoff || "준비"}
                          onChange={(e) =>
                            send("paperState", {
                              work: w.id,
                              value: e.target.value,
                            })
                          }
                        >
                          {["준비", "배부", "작성 중", "회수"].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="row">
                      <span className="tag">
                        {w.approved
                          ? "승인 완료"
                          : w.submitted
                            ? "검토 대기"
                            : "작성 중"}
                      </span>
                      {w.submitted &&
                        (n === 1 || ([2, 3].includes(n) && !w.approved)) && (
                          <>
                            {!w.approved && (
                              <>
                                <button
                                  onClick={() =>
                                    send("approve", { work: w.id })
                                  }
                                >
                                  {n === 3 ? "교사 단독 승인" : "승인"}
                                </button>
                                {n === 2 &&
                                  c.format !== "예선·결선" &&
                                  !friendly(c) && (
                                    <button
                                      onClick={() =>
                                        send("approve", {
                                          work: w.id,
                                          teacherOnly: true,
                                        })
                                      }
                                    >
                                      교사 단독 승인
                                    </button>
                                  )}
                              </>
                            )}
                            <button
                              onClick={async () => {
                                const affected = Object.values(c.tasks).filter(
                                  (ids) => ids.includes(w.id),
                                ).length;
                                if (
                                  !affected ||
                                  (await askFirst(
                                    "이 작품을 배정받은 " +
                                      affected +
                                      "명에게서 이 작품만 제외합니다. 돌려줄까요?",
                                  ))
                                )
                                  send("approve", { work: w.id, refuse: true });
                              }}
                            >
                              돌려주기
                            </button>
                          </>
                        )}
                      {n === 3 &&
                        (!c.finalists || c.finalists.includes(w.id)) &&
                        !!c.bonus && (
                          <button
                            onClick={async () => {
                              const v = await askText(
                                "가산점 (최대 " + c.bonus + ")",
                              );
                              if (v !== null)
                                send("extra", { work: w.id, value: +v });
                            }}
                          >
                            가산점 {c.extras[w.id] || 0}
                          </button>
                        )}
                      {!noPrize && n >= 4 && w.approved && (
                        <>
                          <b>
                            {ranks.find((v) => v.work === w.id)?.rank}위 · 추천{" "}
                            {
                              Object.values(c.votes || {}).filter(
                                (k) => k === w.id,
                              ).length
                            }
                            표
                          </b>
                          {n === 4 ? (
                            <Select
                              value={c.awards[w.id] || "선택 안 함"}
                              items={["선택 안 함", ...awards]}
                              set={(v) =>
                                send("award", {
                                  work: w.id,
                                  value: v === "선택 안 함" ? "" : v,
                                })
                              }
                            />
                          ) : (
                            <b>{c.awards[w.id]}</b>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {w.submitted && (
                    <details>
                      <summary>작품 보기</summary>
                      {n >= 2 && w.approved && (
                        <button
                          onClick={async () => {
                            const lesson =
                              c.featured === w.id
                                ? ""
                                : await askText(
                                    "학급과 함께 읽거나 고쳐 쓸 문장과 안내",
                                    w.body.slice(0, 300),
                                  );
                            if (lesson !== null)
                              send("feature", { work: w.id, lesson });
                          }}
                        >
                          {c.featured === w.id
                            ? "함께 읽기 종료"
                            : "익명으로 함께 읽기"}
                        </button>
                      )}
                      <small>
                        {[w.prompt, w.extraPrompt].filter(Boolean).join(" + ")}
                      </small>
                      {n === 6 && (
                        <>
                          <p>{w.feedback}</p>
                          <Again key={w.revision} {...{ w, send, c, r }} />
                          <button
                            onClick={async () => {
                              const text = await askText(
                                "작가에게 보낼 마지막 피드백",
                                w.feedback || "",
                              );
                              if (text !== null)
                                send("feedback", { work: w.id, text });
                            }}
                          >
                            최종 피드백 작성
                          </button>
                        </>
                      )}
                      <article>{w.body || "종이 또는 사진 작품"}</article>
                      {w.recovered && <Recovered w={w} />}
                      {n >= 2 && w.body && <Corrections w={w} teacher />}
                      <Gallery w={w} />
                      <Reader
                        r={r}
                        w={w}
                        key={JSON.stringify([
                          w.photos,
                          w.picture,
                          w.paperPhotos,
                        ])}
                      />
                      {w.revision && (
                        <>
                          <h4>고친 글</h4>
                          <article>{w.revision}</article>
                        </>
                      )}
                      {w.reflection?.map((a, i) => (
                        <p key={i}>
                          {questions[i]} {a}
                        </p>
                      ))}
                    </details>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div data-pane="audit" hidden={current !== "audit"}>
            {n >= 2 && (
              <>
                <h2 className="missingList">심사 관리</h2>
                <div className="panel">
                  {Object.entries(c.tasks).map(([sid, ids]) => {
                    const missing = ids.filter(
                      (k) =>
                        !c.reviews.some(
                          (x) => x.by === sid && x.work === k && !x.invalid,
                        ),
                    );
                    return (
                      <details key={sid} open={!!missing.length && n === 2}>
                        <summary>
                          {r.roster.find((x) => x.id === sid)?.name}　
                          {ids.length - missing.length} / {ids.length}편
                        </summary>
                        {missing.map((k) => (
                          <p key={k}>
                            미완료 ·{" "}
                            {numberOf(c.works.find((w) => w.id === k)!)}{" "}
                            {n < 4 && (
                              <button
                                onClick={async () => {
                                  if (
                                    await askFirst(
                                      "결석 등으로 완료하지 못한 심사를 집계에서 제외할까요? 점수는 만점 대비 비율로 비교합니다.",
                                    )
                                  )
                                    send("excuse", { sid, work: k });
                                }}
                              >
                                미완료 제외
                              </button>
                            )}
                            {n === 2 && (
                              <select
                                value=""
                                onChange={(e) =>
                                  send("supplement", {
                                    sid,
                                    work: k,
                                    to: e.target.value,
                                  })
                                }
                              >
                                <option value="">보완 심사 배정</option>
                                {r.roster
                                  .filter(
                                    (x) =>
                                      !x.absent &&
                                      c.tasks[x.id] &&
                                      !c.tasks[x.id].includes(k) &&
                                      x.id !==
                                        c.works.find((w) => w.id === k)?.author,
                                  )
                                  .map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.name}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </p>
                        ))}
                      </details>
                    );
                  })}
                  <p>
                    점수 조정과 심사평 검토는 위쪽 심사 점검에서 진행하세요.
                  </p>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
function Board() {
  const { r, c, go, send } = useApp();
  const [step, show] = state(-1),
    [sound, audio] = state(false),
    [open, setOpen] = state(false);
  const [large, maximize] = state(false),
    [lesson, teach] = state(false);
  const prizes = [
      ...c.ranks
        .filter((x) => c.awards[x.work])
        .map((x) => ({ ...x, label: c.awards[x.work] }))
        .reverse(),
      ...c.ranks.flatMap((x) => {
        const label =
          c.awardsExtra?.[c.works.find((y) => y.id === x.work)!.author];
        return label ? [{ ...x, label }] : [];
      }),
    ],
    current = prizes[step];
  const w = c.works.find((x) => x.id === current?.work);
  function next() {
    show((n) => n + 1);
    setOpen(false);
    if (sound) {
      const ctx = new AudioContext();
      [392, 523, 659, 784].forEach((hz, i) => {
        const g = ctx.createGain(),
          o = ctx.createOscillator(),
          t = ctx.currentTime + i * 0.12;
        o.frequency.value = hz;
        o.connect(g);
        g.connect(ctx.destination);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        o.start(t);
        o.stop(t + 0.65);
      });
      setTimeout(() => ctx.close(), 1400);
    }
  }
  return (
    <div className="stage">
      <div className="between">
        <button onClick={() => go("manage")}>← 대회 관리</button>
        <button onClick={() => document.documentElement.requestFullscreen?.()}>
          전체 화면
        </button>
      </div>
      <div className="center">
        {r.notice && <div className="announce">{r.notice}</div>}
        {c.bulletin && <div className="announce">{c.bulletin}</div>}
        {large && (
          <div className="bigqr">
            <Qr code={r.code} />
            <h1>{r.code}</h1>
            <button onClick={() => maximize(false)}>닫기</button>
          </div>
        )}
        {lesson && (
          <div className="bigqr">
            <h2>{lessons[c.kind][0]}</h2>
            <p>{c.rule}</p>
            <p>
              {c.words}자 · {c.sentences}문장 · {c.minutes}분
            </p>
            {c.rubric.map((x) => (
              <p key={x.label}>
                {x.label} · {x.max}점
              </p>
            ))}
            <button onClick={() => teach(false)}>닫기</button>
          </div>
        )}
        <b>✦　{r.name}　✦</b>
        <h1>{c.name}</h1>
        {c.stage < 5 ||
        (!!c.guide?.score && c.guide.score !== "공개") ||
        c.purpose === "감상 나눔" ||
        c.purpose === "성장" ? (
          <>
            <div className="join">
              <Qr code={r.code} />
              <strong>{r.code}</strong>
            </div>
            <h2>
              {stages[c.stage]} {c.stage === 1 && <Timer c={c} />}
            </h2>
            <p>
              제출 {c.works.filter((w) => w.submitted).length}편 · 심사{" "}
              {c.reviews.filter((v) => v.by !== "teacher" && !v.invalid).length}{" "}
              / {Object.values(c.tasks).flat().length}건
            </p>
            <div className="row">
              <button onClick={() => maximize(true)}>입장 QR 확대</button>
              <button onClick={() => teach(true)}>학습 목표 · 기준</button>
              {c.stage === 0 && (
                <button
                  className="gold"
                  onClick={() => send("next", { stage: 0 })}
                >
                  글쓰기 시작
                </button>
              )}
              {c.stage === 1 && (
                <button onClick={() => send("clock")}>
                  {c.end ? "잠시 멈춤" : "계속 쓰기"}
                </button>
              )}
              <button onClick={() => setOpen(!open)}>
                글감 {open ? "닫기" : "보기"}
              </button>
            </div>
            <progress
              aria-label="학급 진행률"
              max={Math.max(
                1,
                c.stage < 2
                  ? r.roster.filter((x) => !x.absent).length
                  : Object.values(c.tasks).flat().length,
              )}
              value={
                c.stage < 2
                  ? c.works.filter((x) => x.submitted).length
                  : c.reviews.filter((x) => x.by !== "teacher" && !x.invalid)
                      .length
              }
            />
            {!!c.goal && (
              <b>
                {" "}
                학급 목표 {c.goal}건{" "}
                {c.reviews.filter((v) => !v.invalid && v.by !== "teacher")
                  .length >= c.goal
                  ? "달성!"
                  : "도전 중"}
              </b>
            )}
            {c.featured && (
              <section className="paper">
                <h3>함께 고쳐 쓰기</h3>
                <article>{c.lesson}</article>
                {c.selectedEdit && (
                  <p className="hint">함께 고친 문장 · {c.selectedEdit}</p>
                )}
                <article>
                  {c.works.find((w) => w.id === c.featured)?.body}
                </article>
              </section>
            )}
            {open && c.prompts.map((p) => <p key={p}>{p}</p>)}
          </>
        ) : (
          <>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Trophy size={88} color="#ffd067" />
              {w ? (
                <>
                  <div aria-hidden className="confetti">
                    {Array.from({ length: 30 }, (_, i) => (
                      <i
                        key={i}
                        style={{
                          left: ((i * 13) % 100) + "%",
                          animationDelay: (i % 8) * 0.09 + "s",
                          background: ["#ffd16a", "#ef7e6c", "#72d8b2"][i % 3],
                        }}
                      />
                    ))}
                  </div>
                  <div className="celebrate">✧　✦　 {current.label} 　✦　✧</div>
                  <h2>{w.title}</h2>
                  <p>
                    {w.avatar} {w.pen} 작가님
                  </p>
                  <details>
                    <summary>상장 받기 QR</summary>
                    <Qr code={r.code} />
                    <p>개인 번호로 입장한 뒤 내 결과에서 상장을 받으세요.</p>
                  </details>
                  {open && (
                    <section className="paper">
                      <article>{w.revision || w.body}</article>
                      <Gallery w={w} />
                    </section>
                  )}
                </>
              ) : (
                <h2>
                  {step < 0
                    ? "시상식을 시작합니다"
                    : "모든 작가님, 축하합니다!"}
                </h2>
              )}
            </motion.div>
            <div className="row">
              <button onClick={() => audio(!sound)}>
                소리 {sound ? "켜짐" : "꺼짐"}
              </button>
              {step >= 0 && <button onClick={() => show(-1)}>처음부터</button>}
              {w && <button onClick={() => setOpen(!open)}>작품 감상</button>}
              {step < prizes.length && (
                <button className="gold" onClick={next}>
                  {step < 0 ? "시상식 시작" : "다음"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function StudentHome() {
  const { r, id, pick, send, go, c } = useApp();
  const list = ordered(r).filter((x) => !x.stored);
  const main =
    list.find((x) => x.id === r.today) ||
    list.find((x) => x.stage && x.stage < 5) ||
    list.find(
      (x) =>
        x.stage === 6 &&
        x.works.some((w) => w.author === id && !completed(x, w)),
    ) ||
    list.find((x) => x.stage);
  const [group, filter] = state("진행 중");
  function category(t: Contest) {
    return !t.stage ? "예약 수업" : t.stage >= 5 ? "지난 수업" : "진행 중";
  }
  const rest = list.filter((x) => x !== main),
    groups = ["진행 중", "예약 수업", "지난 수업"].filter((x) =>
      rest.some((t) => category(t) === x),
    );
  const chosen = groups.includes(group) ? group : groups[0];
  const render = (t: Contest) => {
    const w = t.works.find((x) => x.author === id);
    const mine = t.reviews.filter((x) => x.by === id && !x.invalid);
    return (
      <div
        className={t === main ? "panel stack task5" : "panel stack"}
        key={t.id}
      >
        <div className="between">
          <b className="tag">
            {r.today === t.id
              ? "선생님이 지정한 오늘의 수업"
              : !t.stage
                ? "예약 대회"
                : t.stage >= 5
                  ? "종료 대회"
                  : "진행 중"}{" "}
            · {stages[t.stage]}
          </b>
          {t.stage === 1 && <Timer c={t} />}
        </div>
        <h3>{t.name}</h3>
        {main === t && <StudentPath t={t} id={id} />}
        {t.id !== c?.id && t.bulletin && <p className="hint">{t.bulletin}</p>}
        {t.id !== c?.id && t.signals?.[id]?.message && (
          <p>개별 안내 · {t.signals[id].message}</p>
        )}
        {lateOpen(t, id) && !!t.lateUntil?.[id] && (
          <b>
            추가 제출 · {new Date(t.lateUntil[id]).toLocaleTimeString("ko")}까지
          </b>
        )}
        {w?.paper && !w.submitted && (
          <p>
            {numberOf(w)} · {w.handoff || "준비"} · 종이를 선생님께 제출하세요.
          </p>
        )}
        <small>{t.rule}</small>
        {!!t.goal && (
          <b>
            공동 목표 · {t.classTotal || 0}/{t.goal}건{" "}
            {(t.classTotal || 0) >= t.goal && "달성!"}
          </b>
        )}
        {!t.stage && <p>{new Date(t.start).toLocaleString("ko")} 시작 예정</p>}
        {((w?.submitted && t.stage === 1) ||
          (writingOpen(t, id) && !t.suspended)) &&
          (w?.submitted ? (
            <details className="receipt5">
              <summary>✓ 제출 완료 · {numberOf(w)}</summary>
              <strong>{w.title}</strong>
              {w.activity && (
                <small> · {new Date(w.activity).toLocaleString("ko")}</small>
              )}
              <article>{w.body}</article>
              <Gallery w={w} />
            </details>
          ) : (
            <button
              className="primary writeAction"
              onClick={() => pick(t.id, "write")}
            >
              <PenLine size={18} />
              {w ? "이어서 쓰기" : "작품 쓰기"}
              <ArrowRight size={16} />
            </button>
          ))}
        {w?.activity && !w.submitted && (
          <small>
            ✓ 마지막 저장 {new Date(w.activity).toLocaleTimeString("ko")}
          </small>
        )}

        <Deadline c={t} />
        {t.suspended && (
          <p>{t.explanation || "선생님이 수업을 잠시 멈췄어요."}</p>
        )}
        {t.featured && (
          <details>
            <summary>함께 읽고 고치기</summary>
            <p>{t.lesson}</p>
            {t.selectedEdit && (
              <p className="hint">함께 고친 문장 · {t.selectedEdit}</p>
            )}
            <button
              onClick={async () => {
                const text = await askText(
                  "함께 고쳐 쓸 문장을 제안하세요.",
                  t.sharedEdits?.[id] || "",
                );
                if (text) send("propose", { cid: t.id, text });
              }}
            >
              고친 문장 제안하기
            </button>
            <article>{t.works.find((w) => w.id === t.featured)?.body}</article>
          </details>
        )}
        {t.stage === 3 && <p>선생님이 채점하고 있어요.</p>}
        {t.stage === 2 && !!t.tasks[id]?.length && <Practice contest={t} />}
        {t.stage === 2 &&
          !t.suspended &&
          (t.tasks[id]?.length ? (
            <button className="primary" onClick={() => pick(t.id, "review")}>
              심사위원 활동 {mine.length}/{t.tasks[id].length} · 약{" "}
              {Math.max(0, t.tasks[id].length - mine.length) * 2}분 남음
            </button>
          ) : (
            <p>심사를 기다리고 있어요.</p>
          ))}
        {t.stage === 4 && <p>시상식 준비 중입니다.</p>}
        {t.stage >= 5 && w?.approved && (
          <button className="gold" onClick={() => pick(t.id, "reflect")}>
            내 결과 · {t.stage === 6 ? "되돌아보기" : "심사평"}
          </button>
        )}
      </div>
    );
  };
  return (
    <div className="studioHome5 stack">
      <div className="between hello5">
        <div>
          <small>{r.name}</small>
          <h1>{r.roster[0].name} 작가실</h1>
        </div>
        <button onClick={() => send("read")}>대회 새로고침</button>
      </div>
      {main ? (
        render(main)
      ) : (
        <section className="panel">
          <h2>수업을 기다리고 있어요</h2>
          <p>선생님이 수업을 열면 지금 할 일이 여기에 나타나요.</p>
        </section>
      )}
      {main && <FreeTime t={main} />}
      <div className="deskLinks5">
        <button onClick={() => go("daily")}>매일 글쓰기</button>
        <button onClick={() => go("publisher")}>나의 출판사</button>
        <button onClick={() => go("mine")}>
          <Feather />내 작품{" "}
          {
            r.contests.filter((t) =>
              t.works.some((w) => w.author === id && w.submitted),
            ).length
          }
          편
        </button>
        <button onClick={() => go("museum")}>
          <BookOpen />
          우리 반 문학관
        </button>
      </div>
      {rest.length > 0 && (
        <details className="panel">
          <summary>다른 수업 {rest.length}개</summary>
          <div className="pills5">
            {groups.map((x) => (
              <button
                key={x}
                aria-pressed={chosen === x}
                onClick={() => filter(x)}
              >
                {x}
              </button>
            ))}
          </div>
          {rest.filter((t) => category(t) === chosen).map(render)}
        </details>
      )}
      <h2>나의 성장 기록</h2>
      <div className="row">
        <button
          onClick={async () => {
            const text = await askText(
              "다음 글쓰기에서 해내고 싶은 일",
              r.roster[0].goalText || "",
            );
            if (text !== null) send("goalText", { text });
          }}
        >
          다음 목표 작성
        </button>
        <button
          onClick={async () => {
            const text = await askText(
              "작가 소개 · 실명이나 연락처는 적지 마세요.",
              r.roster[0].bio || "",
            );
            if (text !== null) send("profile", { text });
          }}
        >
          작가 소개 쓰기
        </button>
      </div>
      <Progress />
    </div>
  );
}
async function jpeg(file: File) {
  const bmp = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    ratio = Math.min(1, 1650 / Math.max(bmp.width, bmp.height));
  canvas.width = bmp.width * ratio;
  canvas.height = bmp.height * ratio;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
function Writer() {
  const { r, c, id, go, send, msg, guard, vault } = useApp();
  const existing = c.works.find((w) => w.author === id);
  const hasMaterials = !!(
    c.guide?.target ||
    c.guide?.reading ||
    c.guide?.media?.length ||
    c.guide?.link
  );
  const key = ["writing", r.code, c.id, id].join("-");
  const [v, update] = state<any>(
    () =>
      existing || {
        pen: "",
        title: "",
        body: "",
        avatar: "🦊",
        prompt: "",
        picture: "",
      },
  );
  const [expressions, tag] = state<string>("");
  const [stars, star] = state<string[]>([]);
  const saved = useRef(existing ? JSON.stringify(existing) : JSON.stringify(v));
  const [conflict, conflicted] = state<any>(null);
  const draftRef = useRef(v);
  draftRef.current = v;
  const [status, info] = state(""),
    [ready, start] = state(false),
    [sending, wait] = state(false),
    [focus, big] = state(false),
    [size, font] = useSetting("size", parseInt(r.grade) <= 2 ? 23 : 19),
    [space, setSpace] = useSetting("space", 1.9),
    [sheet, setSheet] = useSetting("sheet", 0),
    [fold, collapse] = state(!!existing?.prompt),
    [planning, planView] = state(false);
  const [note, errorNote] = state(""),
    [offline, changeNet] = state(false);
  const [undo, keepText] = state<string | null>(null);
  const restore = (body: string) => {
    keepText(draftRef.current.body);
    patch({ body });
  };
  effect(() => {
    const update = () => {
      changeNet(!navigator.onLine);
      const vp = window.visualViewport;
      const height = vp?.height || innerHeight,
        cover = Math.max(0, innerHeight - height - (vp?.offsetTop || 0));
      document.documentElement.style.setProperty(
        "--kbd5",
        cover > 100 ? cover + "px" : "0px",
      );
      document.documentElement.style.setProperty("--vh5", height + "px");
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      document.documentElement.style.removeProperty("--kbd5");
      document.documentElement.style.removeProperty("--vh5");
    };
  }, []);
  const version = useRef(existing?.version),
    save = useRef(Promise.resolve<any>(null)),
    submitted = useRef(false);
  const patch = (p: any) => {
    errorNote("");
    update((x) => ({ ...x, ...p }));
  };
  effect(() => {
    readLocal(key, vault)
      .then((obj) => {
        if (
          obj &&
          !existing?.submitted &&
          (obj.version === version.current || !existing)
        )
          update(obj);
        else if (obj && !existing?.submitted && obj.body !== existing?.body)
          conflicted(obj);
      })
      .catch(() => {
        conflicted({});
        info("기기 저장본을 열 수 없어요. 다시 입장하세요.");
      })
      .finally(() => start(true));
  }, []);
  const sync = (a: string, data: any) => {
    save.current = save.current
      .then(async () => {
        if (
          submitted.current ||
          (a === "draft" && saved.current === JSON.stringify(data))
        )
          return true;
        const out = await send(a, { ...data, version: version.current });
        if (out) {
          version.current = out.room.contests
            .find((x) => x.id === c.id)
            .works.find((x) => x.author === id).version;
          saved.current = JSON.stringify(data);
          if (a !== "submit")
            await saveLocal(
              key,
              {
                ...draftRef.current,
                version: version.current,
              },
              vault,
            ).catch(() => {});
          info(
            JSON.stringify(draftRef.current) === saved.current || a === "submit"
              ? "✓ 서버 저장 완료 · " + new Date().toLocaleTimeString("ko")
              : "저장 중…",
          );
          if (a === "submit") {
            submitted.current = true;
            await dropLocal(key).catch(() => {});
            guard.current = null;
            go("student");
          }
        } else info("기기에 임시 저장 · 서버 저장 다시 시도");
        return out;
      })
      .catch(() => info("저장 실패 · 연결을 확인하세요."));
    return save.current;
  };
  const uploadBusy = useRef(false);
  uploadBusy.current = sending;
  effect(() => {
    if (!ready || c.suspended || existing?.submitted || !writingOpen(c, id))
      return;
    const flush = async () => {
      if (submitted.current) return true;
      if (uploadBusy.current || conflict) return false;
      const current = draftRef.current;
      if (saved.current === JSON.stringify(current)) return true;
      if (!current.pen?.trim() || !current.prompt) {
        if (
          !current.body &&
          !current.title &&
          !current.picture &&
          !current.plan?.some(Boolean)
        )
          return true;
        info("필명과 글감을 먼저 정해 주세요.");
        return false;
      }
      await sync("draft", current);
      return saved.current === JSON.stringify(draftRef.current);
    };
    guard.current = flush;
    return () => {
      if (guard.current === flush) guard.current = null;
    };
  }, [
    ready,
    c.suspended,
    existing?.submitted,
    conflict,
    c.stage,
    c.closeAt,
    c.lateUntil?.[id],
    c.late?.includes(id),
  ]);
  effect(() => {
    if (!ready || conflict || existing?.submitted || submitted.current) return;
    saveLocal(key, { ...v, version: version.current }, vault).catch(() =>
      info("기기 저장 공간을 확인해 주세요."),
    );
    if (
      c.suspended ||
      !writingOpen(c, id) ||
      !v.pen.trim() ||
      !v.prompt ||
      (existing && JSON.stringify(existing) === JSON.stringify(v))
    )
      return;
    info("저장 중…");
    const t = setTimeout(() => sync("draft", v), 1300);
    const online = () => sync("draft", v);
    const retry = setInterval(() => {
      if (
        navigator.onLine &&
        saved.current !== JSON.stringify(v) &&
        !c.suspended
      )
        sync("draft", v);
    }, 18000);
    window.addEventListener("online", online);
    return () => {
      clearTimeout(t);
      clearInterval(retry);
      window.removeEventListener("online", online);
    };
  }, [v, ready, conflict, c.suspended, c.stage, c.closeAt]);
  const [, redraw] = state(0);
  effect(() => {
    if (!c.closeAt && !c.lateUntil?.[id]) return;
    const timer = setInterval(() => redraw((x) => x + 1), 500);
    return () => clearInterval(timer);
  }, [c.closeAt, c.lateUntil?.[id]]);
  const metrics = units(v.body);
  if (!writingOpen(c, id) || existing?.submitted)
    return (
      <div
        className="hint"
        data-saving={
          !submitted.current &&
          !existing?.submitted &&
          saved.current !== JSON.stringify(v)
        }
      >
        <p>글쓰기가 끝났어요. 작가실로 돌아가세요.</p>
        {!existing?.submitted && !!v.body && (
          <button
            onClick={() =>
              download("내 원고.txt", [v.title, v.body].join("\n"))
            }
          >
            남은 원고 내려받기
          </button>
        )}
      </div>
    );
  return (
    <form
      noValidate
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          !e.nativeEvent.isComposing &&
          e.target instanceof HTMLInputElement &&
          e.target.type === "text"
        ) {
          e.preventDefault();
          if (e.target.placeholder === "작품 제목")
            document.querySelector<HTMLTextAreaElement>(".manuscript")?.focus();
        }
      }}
      className={"writer stack " + (focus ? "concentrate" : "")}
      data-saving={
        !submitted.current &&
        !existing?.submitted &&
        (!!conflict || sending || saved.current !== JSON.stringify(v))
      }
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
            "data-submit",
          ) !== "work"
        )
          return;
        if (!v.pen?.trim() || !v.prompt || !v.title?.trim()) {
          collapse(false);
          big(false);
          const field = !v.pen?.trim()
            ? "필명"
            : !v.prompt
              ? "글감"
              : "작품 제목";
          errorNote(
            field === "필명"
              ? "친구에게 보여 줄 필명을 적어 주세요."
              : field === "글감"
                ? "오늘의 글감을 골라 주세요."
                : "작품 제목을 적어 주세요.",
          );
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLElement>(
                ".writer " +
                  (field === "필명"
                    ? ".writer-options input[required]"
                    : field === "글감"
                      ? ".writer-options select"
                      : "input[placeholder='작품 제목']"),
              )
              ?.focus(),
          );
          return;
        }
        const noBody = !v.body?.trim();
        if (
          (c.mode === modes[0] && noBody) ||
          (c.mode === modes[1] && !v.picture) ||
          (c.mode === modes[3] && noBody && !v.picture && !v.paper)
        ) {
          const issue =
            c.mode === modes[1]
              ? "손글씨 사진을 첨부해 주세요."
              : c.mode === modes[0]
                ? "원고에 글을 써 주세요."
                : "글을 쓰거나 사진을 첨부해 주세요. 종이에 썼다면 아래에서 표시해 주세요.";
          big(false);
          errorNote(issue);
          msg(issue);
          requestAnimationFrame(() => {
            if (c.mode === modes[1]) {
              const box = document.querySelector<HTMLDetailsElement>(
                ".sheet5 .attachments5",
              );
              if (box) {
                box.open = true;
                box.scrollIntoView({ block: "center" });
              }
            } else
              document
                .querySelector<HTMLTextAreaElement>(".manuscript")
                ?.focus();
          });
          return;
        }
        const issues = limits(c, v, id);
        if (c.policy === "엄격형" && issues.length) {
          errorNote(issues.join(" · "));
          return msg(issues.join(" · "));
        }
        if (
          c.policy === "권장형" &&
          issues.length &&
          !(await askFirst(issues.join(" · ") + "\n그래도 제출할까요?"))
        )
          return;
        if (
          !sending &&
          (await askFirst(
            "제출한 뒤에는 선생님이 돌려주셔야 수정할 수 있어요. 제출할까요?",
          ))
        ) {
          wait(true);
          await sync("submit", { ...v, confirmed: true });
          wait(false);
        }
      }}
    >
      {conflict && (
        <div className="hint stack" role="alert">
          <b>이 기기와 서버에 서로 다른 글이 있어요.</b>
          <article>{conflict.body}</article>
          <div className="row">
            <button
              type="button"
              onClick={() => {
                update({ ...v, ...conflict, version: version.current });
                conflicted(null);
              }}
            >
              기기 글로 이어쓰기
            </button>
            <button
              type="button"
              onClick={() => {
                conflicted(null);
                update(existing);
              }}
            >
              서버 글 유지
            </button>
          </div>
        </div>
      )}
      <div className="between writerHead5">
        <h2>{c.name}</h2>
        <Timer c={c} />
      </div>
      {note && (
        <p role="alert" className="error5">
          {note}
        </p>
      )}
      <div className="row writerTools5">
        {!focus && (
          <button type="button" onClick={() => collapse(!fold)}>
            {fold ? v.pen + " · 글감 변경" : "필명 · 글감 접기"}
          </button>
        )}
        <button
          type="button"
          className="soft"
          onClick={() => planView(!planning)}
        >
          생각 정리
        </button>
        {existing?.drafts?.length ? (
          <select
            aria-label="이전 글 복원"
            value=""
            onChange={async (e) => {
              const idx = +e.target.value;
              if (await askFirst("현재 본문을 이전 버전으로 바꿀까요?")) {
                keepText(v.body);
                patch({ body: existing.drafts![idx] });
              }
            }}
          >
            <option value="">이전 글 복원</option>
            {existing.drafts.map((d, i) => (
              <option key={i} value={i}>
                {i + 1}. {d.slice(0, 20)}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      {!focus && !fold && (
        <section className="panel stack writer-options">
          {c.seriesId && (
            <>
              <b>
                {c.lessonNo}차시 성장 목표 · {c.rule}
              </b>
              {(c.lessonNo || 1) > 1 && (
                <SourceList
                  key={c.id}
                  apply={async (body) => {
                    if (
                      !v.body ||
                      (await askFirst("지금 쓴 글을 이전 글로 바꿀까요?"))
                    )
                      restore(body);
                  }}
                />
              )}
            </>
          )}
          {existing?.paperPhotos?.length ? <Gallery w={existing} /> : null}
          {existing?.recovered && <Recovered w={existing} apply={restore} />}
          <Field label="나의 필명">
            <div className="row">
              <input
                required
                maxLength={24}
                value={v.pen}
                placeholder="친구들이 모르는 필명을 지어요"
                className="grow"
                onChange={(e) => patch({ pen: e.target.value })}
              />
              <button
                type="button"
                onClick={() =>
                  patch({
                    pen:
                      ["새벽", "노란", "졸린", "하늘", "연두"][
                        Math.floor(Math.random() * 5)
                      ] +
                      ["고양이", "고래", "연필", "사자", "토끼"][
                        Math.floor(Math.random() * 5)
                      ] +
                      Math.floor(Math.random() * 99),
                  })
                }
              >
                <Shuffle size={16} /> 추천
              </button>
            </div>
          </Field>
          <div className="row">
            {["🐱", "🐰", "🐻", "🦊", "🐧", "🐨"].map((avatar) => (
              <button
                type="button"
                className={avatar === v.avatar ? "gold" : ""}
                key={avatar}
                onClick={() => patch({ avatar })}
              >
                {avatar}
              </button>
            ))}
          </div>
          <Field label="오늘의 글감">
            <select
              required
              value={v.prompt}
              onChange={(e) => {
                patch({ prompt: e.target.value, extraPrompt: "" });
                if (v.pen && !c.blend && e.target.value) collapse(true);
              }}
            >
              <option value="">글감을 골라 주세요</option>
              {c.prompts.map((x, i) => (
                <option
                  key={x}
                  disabled={
                    !!c.limit &&
                    c.counts![i] >= c.limit &&
                    existing?.prompt !== x
                  }
                  value={x}
                >
                  {x} ({c.counts![i]}
                  {c.limit ? "/" + c.limit : ""}명)
                </option>
              ))}
            </select>
          </Field>
          {c.blend && (
            <Field label="섞어 쓸 글감 (선택)">
              <select
                value={v.extraPrompt || ""}
                onChange={(e) => patch({ extraPrompt: e.target.value })}
              >
                <option value="">한 가지로 쓰기</option>
                {c.prompts
                  .filter((p) => p !== v.prompt)
                  .map((p) => (
                    <option key={p}>{p}</option>
                  ))}
              </select>
            </Field>
          )}
          <details>
            <summary>글감 카드 · 찜 {stars.length}개</summary>
            {c.prompts.map((p, i) => (
              <div className="row item" key={p}>
                <button
                  type="button"
                  aria-label={"찜 " + p}
                  onClick={() =>
                    star(
                      stars.includes(p)
                        ? stars.filter((x) => x !== p)
                        : [...stars, p],
                    )
                  }
                >
                  {stars.includes(p) ? "★" : "☆"}
                </button>
                <button
                  className="grow text"
                  type="button"
                  disabled={
                    !!c.limit &&
                    c.counts![i] >= c.limit &&
                    existing?.prompt !== p
                  }
                  onClick={() => {
                    patch({ prompt: p, extraPrompt: "" });
                    if (v.pen && !c.blend) collapse(true);
                  }}
                >
                  {p} · {c.counts![i]}명
                </button>
              </div>
            ))}
          </details>
          <div className="hint">
            {c.rule} · {c.words}자, {c.sentences}문장 이상 · {c.mode}
          </div>
          <details>
            <summary>평가 기준 미리 보기</summary>
            {c.rubric.map((x, i) => (
              <p key={i}>
                {x.label} · {x.max}점
              </p>
            ))}
          </details>
        </section>
      )}
      <div className={(planning || hasMaterials) && !focus ? "plan-grid" : ""}>
        {hasMaterials && !planning && !focus && <Materials {...{ r, c, id }} />}
        {planning && !focus && (
          <section className="panel stack">
            <h3>{lessons[c.kind][0]}</h3>
            {lessons[c.kind].slice(1, -1).map((x, i) => (
              <Field key={x} label={x}>
                <textarea
                  rows={2}
                  maxLength={1600}
                  value={v.plan?.[i] || ""}
                  onChange={(e) => {
                    const plan = lessons[c.kind]
                      .slice(1, -1)
                      .map((_, j) =>
                        i === j ? e.target.value : v.plan?.[j] || "",
                      );
                    patch({ plan });
                  }}
                />
              </Field>
            ))}
          </section>
        )}
        <div className={"paper stack sheet5 sheet5-" + sheet}>
          <div className="between">
            <b>
              {[v.prompt, v.extraPrompt].filter(Boolean).join(" + ") ||
                "나의 첫 문장"}
            </b>
            <div className="row">
              <button
                type="button"
                onClick={() => {
                  big(!focus);
                  requestAnimationFrame(() =>
                    document
                      .querySelector(".writerHead5")
                      ?.scrollIntoView({ block: "start" }),
                  );
                }}
              >
                {focus ? "집중 해제" : "집중 모드"}
              </button>
              <PaperTools
                {...{ size, font, space, setSpace, sheet, setSheet }}
              />
            </div>
          </div>
          <input
            aria-label="작품 제목"
            placeholder="작품 제목"
            required
            value={v.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
          {undo !== null && (
            <button
              type="button"
              onClick={() => {
                patch({ body: undo });
                keepText(null);
              }}
            >
              불러오기 전 원고로 되돌리기
            </button>
          )}
          {c.mode !== modes[2] && (
            <>
              <textarea
                className="manuscript"
                aria-label="나의 원고"
                style={{
                  fontSize: size,
                  lineHeight: space,
                  backgroundSize: "100% " + size * space + "px",
                  backgroundAttachment: "local",
                }}
                placeholder="어떤 일이 있었나요? 여기에 이야기를 써 보세요."
                rows={11}
                value={v.body}
                maxLength={18000}
                onChange={(e) => patch({ body: e.target.value })}
              />
              {sheet === 1 && <Letters text={v.body} />}
              <small className="metric5">
                {metrics.chars} / {c.words}자　·　{metrics.lines} /{" "}
                {c.sentences}
                문장 (참고)
              </small>
              {[4, 5].includes(c.kind) && (
                <Field
                  label={
                    "찾아볼 표현을 쉼표로 구분해 입력하세요 · 본문 일치 " +
                    new Set(
                      expressions
                        .split(",")
                        .map((x) => x.trim())
                        .filter((x) => x && v.body.includes(x)),
                    ).size +
                    " / 3개"
                  }
                >
                  <input
                    value={expressions}
                    onChange={(e) => tag(e.target.value)}
                  />
                </Field>
              )}
              <details className="attachments5" open={c.mode === modes[1]}>
                <summary>사진 · 그림 첨부 {v.picture ? "완료" : ""}</summary>
                <Images
                  items={[v.picture, ...(v.photos || [])].filter(Boolean)}
                  change={(a: string[]) =>
                    patch({ picture: a[0] || "", photos: a.slice(1) })
                  }
                  busy={sending}
                  wait={wait}
                />
              </details>
              <Reader
                r={r}
                w={v}
                apply={restore}
                key={JSON.stringify([v.photos, v.picture, v.paperPhotos])}
              />
            </>
          )}
          {[modes[2], modes[3]].includes(c.mode) && (
            <label>
              <input
                type="checkbox"
                checked={!!v.paper}
                onChange={(e) => patch({ paper: e.target.checked })}
              />{" "}
              종이에 썼어요. 작품 번호를 적고 선생님께 건네면 회수 후 제출
              처리돼요.
            </label>
          )}
          {c.guide && <Missions {...{ c, v }} />}
          {!!c.guide?.coach && <StudentCoach {...{ r, c, v }} />}
          {(c.support ?? 4) > 0 && (
            <WritingCoach c={c} v={v} plan={() => planView(true)} />
          )}
          <details>
            <summary>글쓰기 목표와 평가 기준</summary>
            <p>{c.rule}</p>
            {c.rubric.map((row, i) => (
              <div key={i}>
                <b>{row.label}</b> · {descriptor(row.label, 1)}
              </div>
            ))}
          </details>
        </div>
      </div>
      <div className="between sticky">
        <small
          role="status"
          className={status.includes("완료") ? "saved" : "saving"}
        >
          {offline
            ? "인터넷 끊김 · 연결되면 다시 저장해요"
            : status ||
              (existing ? "서버 원고 불러옴" : "필명과 글감 선택 후 자동 저장")}
        </small>
        <button
          type="button"
          className="bare"
          onClick={() =>
            download(
              "내 글.txt",
              [v.title, ...(v.plan || []), v.body].join("\n"),
            )
          }
        >
          원고 받기
        </button>
        <div className="row">
          <button type="button" onClick={() => sync("draft", v)}>
            임시 저장
          </button>
          <button
            className="primary"
            type="submit"
            data-submit="work"
            disabled={sending || c.suspended || !!conflict}
          >
            작품 제출
          </button>
        </div>
      </div>
    </form>
  );
}
function Judge() {
  const { c, id, guard, msg } = useApp(),
    teacher = id === "teacher";
  const list = teacher
    ? c.works
        .filter(
          (w) => w.approved && (!c.finalists || c.finalists.includes(w.id)),
        )
        .map((w) => w.id)
        .sort(
          (a, b) =>
            Number(c.deferred?.includes(a) || false) -
            Number(c.deferred?.includes(b) || false),
        )
    : (c.tasks[id] || []).filter((k) =>
        c.works.some((w) => w.approved && w.id === k),
      );
  const seen = c.reviews
    .filter((v) => v.by === id && !v.invalid && list.includes(v.work))
    .map((v) => v.work);
  const [chosen, choose] = state(""),
    [switching, switchTo] = state(false);
  const k = list.includes(chosen)
    ? chosen
    : list.find((x) => !seen.includes(x)) || list[0];
  const work = c.works.find((w) => w.id === k);
  if (!work || ![2, 3].includes(c.stage) || (!teacher && c.stage !== 2))
    return <p>심사가 종료되었습니다. 작가실로 돌아가세요.</p>;
  return (
    <>
      <div className="between">
        <h2>
          {teacher ? "교사 채점" : "심사위원 활동"}　{seen.length}/{list.length}
        </h2>
        <select
          aria-label="심사 작품"
          disabled={switching}
          value={k}
          onChange={async (e) => {
            const next = e.target.value;
            switchTo(true);
            const ok = !guard.current || (await guard.current());
            switchTo(false);
            if (!ok) {
              msg("저장 확인 후 이동해 주세요.");
              return;
            }
            choose(next);
          }}
        >
          {list.map((x) => (
            <option value={x} key={x}>
              {c.deferred?.includes(x) ? "보류 · " : ""}
              {seen.includes(x) ? "✓ " : ""}
              {numberOf(c.works.find((w) => w.id === x)!)}
            </option>
          ))}
        </select>
      </div>
      <ReviewForm
        key={k}
        w={work}
        next={() => {
          const todo = list.find((x) => x !== k && !seen.includes(x));
          if (todo) choose(todo);
          return !!todo;
        }}
      />
    </>
  );
}
function ReviewForm({ w, next }: { w: Work; next: () => boolean }) {
  const { r, c, id, send, msg, go, guard } = useApp(),
    teacher = id === "teacher";
  const old = c.reviews.find((v) => v.by === id && v.work === w.id);
  const rows =
    teacher && c.method === methods[1]
      ? [{ label: "교사 종합 점수", max: 200 }]
      : c.rubric.filter((x) => teacher || !x.teacher);
  const book = useNotebook(w.id, {
    marks: old?.marks || rows.map(() => -1),
    note: old?.note || "",
    quote: old?.quote || "",
    improve: old?.improve || "",
  });
  const { marks, note, quote, improve } = book.data,
    setMarks = (marks: number[]) => book.patch({ marks }),
    write = (note: string) => book.patch({ note });
  const [busy, wait] = state(false),
    [rating, toggle] = state(false);
  const noScore = !teacher && c.format === "감상 중심";
  const start = useRef(Date.now());
  const peerScores = c.reviews
    .filter(
      (v) =>
        v.work === w.id &&
        v.by !== "teacher" &&
        v.by !== w.author &&
        !v.invalid &&
        v.marks.length,
    )
    .map((x) => x.points);
  const phrases = r.phrases || [
    "상황을 구체적으로 표현한 점이 좋습니다.",
    "인물의 마음이 어떻게 달라졌는지 덧붙여 보세요.",
    "마지막 문장을 조금 더 인상적으로 완성해 보세요.",
  ];

  const excerpt = (body: string) => {
    const at = quote ? body.indexOf(quote) : -1;
    return at < 0 ? (
      body
    ) : (
      <>
        {body.slice(0, at)}
        <mark>{quote}</mark>
        {body.slice(at + quote.length)}
      </>
    );
  };
  effect(() => {
    if (rating && matchMedia("(max-width:870px)").matches)
      document.querySelector(".judging")?.scrollIntoView({ block: "start" });
  }, [rating]);
  return (
    <div
      data-saving={book.dirty.current}
      className={"split judging " + (rating ? "rating" : "reading")}
    >
      <div className="mobile-tabs">
        <button onClick={() => toggle(false)} className={!rating ? "dark" : ""}>
          작품 보기
        </button>
        <button onClick={() => toggle(true)} className={rating ? "dark" : ""}>
          심사표
        </button>
      </div>
      <section className="paper">
        <small>
          {numberOf(w)} {w.pen} {w.author === id && " · 자기 평가 (합산 제외)"}
        </small>
        <h2>{w.title}</h2>
        <article>
          {w.body
            ? excerpt(w.body)
            : !w.picture
              ? "같은 번호의 종이 작품을 읽어 주세요."
              : ""}
        </article>
        <Gallery w={w} />
        <button
          type="button"
          onClick={async () => {
            const q =
              window.getSelection()?.toString().trim() ||
              (await askText("의견을 남길 문장을 작품에서 옮겨 적으세요."));
            if (q && w.body.includes(q)) {
              book.patch({ quote: q.slice(0, 250) });
              toggle(true);
            } else if (q) msg("작품에 있는 문장을 골라 주세요.");
          }}
        >
          선택한 문장에 의견 쓰기
        </button>
        {!teacher &&
          (!c.purpose || c.purpose === "대회") &&
          w.author !== id && (
            <button
              type="button"
              onClick={async () => {
                if (await send("vote", { work: w.id }))
                  msg("작품을 추천했습니다.");
              }}
            >
              {c.pick === w.id
                ? "★ 내가 추천한 작품"
                : "☆ 이 작품 추천하기 (한 편)"}
            </button>
          )}
      </section>
      <form
        className="panel stack"
        onKeyDown={(e) => {
          if (teacher && e.ctrlKey && e.key === "Enter" && !busy) {
            e.preventDefault();
            e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!noScore && marks.includes(-1))
            return msg("각 항목의 점수를 골라 주세요.");
          wait(true);
          const done = await book.commit("review", {
            quote,
            improve,
            work: w.id,
            marks,
            note,
            seconds: (Date.now() - start.current) / 1000,
          });
          wait(false);
          if (done) {
            if (!next()) {
              msg("심사를 모두 마쳤어요.");
              go(teacher ? "manage" : "student");
            }
            window.scrollTo(0, 0);
          }
        }}
      >
        <small>{book.status}</small>
        {!teacher && (
          <small>
            {old?.quality} · 잘한 점과 바라는 점 예시
            <br />
            {Number.parseInt(r.grade) <= 2
              ? "‘사각사각’이 재미있어. 무슨 색이었는지 궁금해."
              : Number.parseInt(r.grade) <= 4
                ? "발소리 묘사로 긴장감이 느껴져요. 주인공의 마음도 들려주세요."
                : "둘째 문단의 설문이 주장을 뒷받침해요. 조사 대상과 시기도 밝혀 보면 어때요?"}
            {c.requireQuote && w.body ? " · 근거 문장 필수" : ""}
            {c.requireImprove ? " · 개선할 점 필수" : ""}
          </small>
        )}
        {old?.request && (
          <div className="hint">
            <b>선생님의 수정 요청 · {old.request}</b>
            <p>
              수정 전 · {old.note} {old.improve}
            </p>
            <p>
              수정 후 · {note} {improve}
            </p>
          </div>
        )}
        {teacher && (
          <>
            <div className="between">
              <details>
                <summary>학생 평가 분포 · {peerScores.length}건</summary>
                {!!peerScores.length && (
                  <p>
                    평균 {round(sum(peerScores) / peerScores.length)}점 /{" "}
                    {maximum(c)}점 ·{" "}
                    {peerScores.sort((a, b) => a - b).join(" · ")}
                  </p>
                )}
              </details>
              <button
                type="button"
                onClick={async () => {
                  if (
                    (!guard.current || (await guard.current())) &&
                    (await send("defer", { work: w.id }))
                  ) {
                    const deferred = c.deferred?.includes(w.id);
                    if (!deferred && !next())
                      msg("남은 작품은 목록에서 다시 선택하세요.");
                  }
                }}
              >
                {c.deferred?.includes(w.id) ? "보류 해제" : "채점 보류"}
              </button>
            </div>
            <small>
              숫자로 입력하고 Tab으로 이동하세요. Ctrl + Enter로 제출합니다.
            </small>
          </>
        )}
        <details className="source5">
          <summary>작품 다시 읽기 · {w.title}</summary>
          <article>{excerpt(w.body || "")}</article>
          <Gallery w={w} />
        </details>
        {!noScore && (
          <b className="metric5">
            심사 기준 {marks.filter((x) => x >= 0).length}/{rows.length}개 확인
          </b>
        )}
        {quote && (
          <div className="hint">
            {quote}
            <button type="button" onClick={() => book.patch({ quote: "" })}>
              인용 취소
            </button>
          </div>
        )}
        {teacher && (
          <TeacherCoach
            {...{ r, c, w }}
            apply={(note) => book.patch({ note })}
          />
        )}
        {!noScore && (
          <details>
            <summary>점수별 기준 보기</summary>
            {rows.map((row, i) => (
              <div className="item" key={i}>
                <b>{row.label}</b>
                {[1, 0.8, 0.6, 0.4, 0.2].map((x) => (
                  <p key={x}>
                    {Math.round(x * row.max)}점 ·{" "}
                    {c.guide?.descriptors?.[c.rubric.indexOf(row)]?.split("\n")[
                      x >= 0.9 ? 2 : x >= 0.6 ? 1 : 0
                    ] || descriptor(row.label, x)}
                  </p>
                ))}
              </div>
            ))}
          </details>
        )}
        {!noScore &&
          rows.map((row, i) => {
            const select = (v: number) =>
              setMarks(marks.map((x, k) => (i === k ? v : x)));
            return (
              <div className="rubric5" key={i}>
                <b>
                  {row.label} · {row.max}점
                </b>
                <small className="level">
                  {marks[i] >= 0
                    ? descriptor(row.label, marks[i] / row.max)
                    : "점수를 고르면 기준이 보여요."}
                </small>
                {teacher ? (
                  <>
                    <input
                      inputMode="numeric"
                      type="number"
                      required
                      min={0}
                      max={row.max}
                      value={marks[i] === -1 ? "" : marks[i]}
                      onChange={(e) =>
                        select(e.target.value === "" ? -1 : +e.target.value)
                      }
                    />
                    <div className="row compact">
                      {Array.from(
                        new Set(
                          [0.4, 0.6, 0.8, 0.9, 1].map((v) =>
                            Math.round(row.max * v),
                          ),
                        ),
                      ).map((n) => (
                        <button type="button" key={n} onClick={() => select(n)}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="row marks">
                    {([4, 5].includes(c.kind) && [20, 30, 10].includes(row.max)
                      ? row.max === 20
                        ? [5, 10, 15, 20]
                        : row.max === 30
                          ? [15, 20, 25, 30]
                          : [4, 6, 8, 10]
                      : Array.from(
                          new Set(
                            [0, 1, 2, 3, 4, 5].map((x) =>
                              Math.round((row.max * x) / 5),
                            ),
                          ),
                        )
                    ).map((x) => (
                      <button
                        type="button"
                        key={x}
                        aria-pressed={marks[i] === x}
                        className={marks[i] === x ? "primary" : ""}
                        onClick={() => select(x)}
                      >
                        {x}점
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        <Field label="한 줄 심사평 · 잘한 점">
          <textarea
            rows={3}
            required
            maxLength={500}
            placeholder="가장 기억에 남는 장면은…"
            value={note}
            onChange={(e) => write(e.target.value)}
          />
        </Field>
        <div className="row">
          {[
            "인상 깊은 표현은 ",
            "나도 따라 하고 싶은 점은 ",
            "더 궁금한 점은 ",
          ].map((x) => (
            <button key={x} type="button" onClick={() => write(note + x)}>
              {x}
            </button>
          ))}
        </div>
        {teacher && (
          <details>
            <summary>내 피드백 문구 · {phrases.length}개</summary>
            {phrases.map((v, i) => (
              <div className="between item" key={i}>
                <button
                  type="button"
                  className="text grow"
                  onClick={() => write((note + " " + v).trim().slice(0, 500))}
                >
                  {v}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    send("phrases", { list: phrases.filter((_, j) => j !== i) })
                  }
                >
                  삭제
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={async () => {
                const v = await askText("자주 쓰는 한 줄 평을 적어 주세요.");
                if (v) send("phrases", { list: [...phrases, v] });
              }}
            >
              새 문구 등록
            </button>
          </details>
        )}
        <Field label="더 좋아질 점">
          <textarea
            placeholder="이렇게 다듬어 보면 어떨까요?"
            rows={2}
            maxLength={300}
            value={improve}
            onChange={(e) => book.patch({ improve: e.target.value })}
          />
        </Field>
        <button
          className="primary"
          disabled={busy || (!teacher && (old?.locked || c.stage !== 2))}
        >
          심사 완료 ·{" "}
          {noScore ? "감상" : sum(marks.filter((x) => x >= 0)) + "점"}
        </button>
      </form>
    </div>
  );
}
function Reflection() {
  const { r, c, id, send, msg } = useApp(),
    w = c.works.find((x) => x.author === id)!;
  const book = useNotebook("reflect", {
    answers: w.reflection || questions.map(() => ""),
    text: w.revision || w.body,
    applied: w.applied || [],
  });
  const { answers, text, applied } = book.data,
    answer = (answers) => book.patch({ answers }),
    write = (text) => book.patch({ text });
  return (
    <div className="writer stack" data-saving={book.dirty.current}>
      <div className="banner">
        <div>
          <small>
            {w.pen} 작가님 · {c.name}
          </small>
          <h2>{w.title}</h2>
          <h3>
            {friendly(c)
              ? "서로의 글을 읽고 나눈 생각"
              : !c.ranks.length
                ? c.guide?.score === "수정 후"
                  ? "고친 글을 제출하면 점수가 보여요"
                  : "글에 대한 의견을 읽어 보세요"
                : c.ranks[0].percent + "점"}
            　{c.awards[w.id]} {c.awardsExtra?.[id]}
          </h3>
        </div>
        <Trophy size={55} />
      </div>
      <div className="panel">
        {w.recovered && (
          <Recovered w={w} apply={c.stage === 6 ? write : undefined} />
        )}
        {!!w.corrections?.length && <Corrections w={w} />}
        {r.roster[0]?.goalText && (
          <div className="item">
            <b>개인 목표 · {r.roster[0].goalText}</b>
            {[true, false].map((value) => (
              <button
                key={String(value)}
                aria-pressed={w.goalCheck?.met === value}
                onClick={() => send("goalCheck", { work: w.id, value })}
              >
                {value ? "달성했어요" : "더 연습할래요"}
                {w.goalCheck?.met === value ? " ✓" : ""}
              </button>
            ))}
          </div>
        )}
        {c.ranks[0]?.peerWeight !== undefined && (
          <details>
            <summary>내 점수 계산 과정</summary>
            {c.ranks.map((x) => (
              <p key={x.work}>
                친구 {x.received}명 평균 {x.peer}점 × {x.peerWeight}% ＋ 교사{" "}
                {x.teacher}점 × {round(100 - x.peerWeight!)}% · 가산점{" "}
                {x.bonusPoints || 0}점 포함 · {x.total}/{x.possible} →{" "}
                {x.percent}점
              </p>
            ))}
          </details>
        )}
        {c.reviews
          .filter((v) => v.by === id && v.quality)
          .map((v) => (
            <p key={v.work}>내 심사평에 대한 선생님 말씀 · {v.quality}</p>
          ))}
        <h3>친구와 선생님의 한 줄 평</h3>
        {w.secondNote && (
          <div className="hint text6">
            수정본에 온 답장 · {w.secondNote.text}
          </div>
        )}
        {w.feedback && <div className="hint">마지막 피드백 · {w.feedback}</div>}
        {(c.awards[w.id] || c.awardsExtra?.[id]) && (
          <button
            onClick={() =>
              printPages(
                c.name,
                [
                  [
                    "상 장",
                    [c.awards[w.id], c.awardsExtra?.[id]]
                      .filter(Boolean)
                      .join(" · "),
                    w.pen + " 작가님",
                    w.title,
                    c.name +
                      "에서 자신만의 이야기를 완성하여 이 상장을 드립니다.",
                  ],
                ],
                "cert",
              )
            }
          >
            나의 상장 인쇄
          </button>
        )}
        {c.reviews
          .filter((v) => ["peer", "teacher"].includes(v.by))
          .map((v, i) => (
            <p className="item" key={i}>
              {v.roundLabel} {v.by === "teacher" ? "선생님" : "친구"} ·{" "}
              {v.quote && "「" + v.quote + "」 "}
              {v.note} {v.improve && " · " + v.improve}
              {c.stage === 6 && (
                <label>
                  <input
                    type="checkbox"
                    checked={applied.includes(v.ref)}
                    onChange={(e) =>
                      book.patch({
                        applied: e.target.checked
                          ? [...applied, v.ref]
                          : applied.filter((x) => x !== v.ref),
                      })
                    }
                  />
                  반영했어요
                </label>
              )}
              {v.by !== "teacher" && (
                <button
                  className="bare"
                  onClick={async () => {
                    const reason =
                      await askText("선생님께 확인을 요청하는 이유");
                    if (reason) send("report", { ref: v.ref, reason });
                  }}
                >
                  신고
                </button>
              )}
            </p>
          ))}
      </div>
      <div className="paper">
        <article>{w.body}</article>
        <Gallery w={w} />
      </div>
      {c.stage === 6 && (
        <section className="panel stack">
          <h2>되돌아보기</h2>
          {c.reflectionRequired && (
            <div className="hint">
              {c.requiredAnswers?.length
                ? "필수 질문에 모두 답하고 원고를 고쳐 주세요."
                : "질문 한 가지 이상에 답하고 원고를 고쳐 주세요."}{" "}
              {completed(c, w) ? "✓ 완료" : "아직 진행 중"}
            </div>
          )}
          <small>{book.status}</small>
          {w.versions?.map((v, i) => (
            <details key={i}>
              <summary>수정본 {i + 1} 보기</summary>
              <article>{v}</article>
              <button onClick={() => write(v)}>이 버전 불러오기</button>
            </details>
          ))}
          {c.works
            .filter((x) => c.awards[x.id])
            .map((x) => (
              <details key={x.id}>
                <summary>
                  {c.awards[x.id]} · {x.title}
                </summary>
                <article>{x.body}</article>
                <button
                  onClick={async () => {
                    const text =
                      window.getSelection()?.toString() ||
                      (await askText(
                        "작품에서 간직할 문장을 그대로 적어 주세요.",
                      ));
                    if (text) send("collect", { work: x.id, text });
                  }}
                >
                  표현 모으기
                </button>
                <Gallery w={x} />
              </details>
            ))}
          <details>
            <summary>나의 표현 보관함 · {w.quotes?.length || 0}</summary>
            {w.quotes?.map((q) => (
              <p key={q}>{q}</p>
            ))}
          </details>
          {w.returnNote && <b role="alert">다시 써 주세요 · {w.returnNote}</b>}
          {questions.map((q, i) => (
            <Field
              key={i}
              label={
                i +
                1 +
                ". " +
                (c.requiredAnswers?.includes(i) ? "[필수] " : "") +
                (i === 2 ? lessons[c.kind].at(-1) : q)
              }
            >
              <textarea
                rows={2}
                value={answers[i]}
                onChange={(e) =>
                  answer(answers.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
            </Field>
          ))}
          <div className="compare revision5">
            <section>
              <b>처음 쓴 글</b>
              <Gallery w={w} />
              <Marked w={w} />
            </section>
            <Field label="고쳐 쓴 글">
              <textarea
                rows={10}
                id="revision4"
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </Field>
          </div>
          <ChangeText a={w.body} b={text} />
          <button
            className="primary"
            onClick={async () => {
              if (await book.commit("reflect", { answers, text, applied }))
                msg("고친 글과 생각을 보관했어요.");
            }}
          >
            {c.reflectionRequired ? "고쳐쓰기 최종 제출" : "되돌아보기 저장"}
          </button>
          <button onClick={() => book.saveDraft()}>되돌아보기 임시 저장</button>
          <small>
            {book.status} ·{" "}
            {remainingSteps(c, w, answers, text).join(" · ") ||
              (completed(c, w) && !book.dirty.current
                ? "제출 완료"
                : "최종 제출할 수 있어요.")}
          </small>
        </section>
      )}
    </div>
  );
}

function Results() {
  const { r, c } = useApp(),
    scores = grade(c);
  const rows = scores.map((x) => {
    const w = c.works.find((t) => t.id === x.work)!;
    return [
      x.rank,
      r.roster.find((s) => s.id === w.author)?.name || "",
      w.pen,
      w.title,
      x.peer,
      x.teacher,
      x.total,
      x.possible,
      x.percent,
      x.missing,
      [c.awards[w.id], c.awardsExtra?.[w.author]].filter(Boolean).join(" · "),
    ];
  });
  const columns = [
    "순위",
    "학생",
    "필명",
    "작품명",
    "친구(%)",
    "교사(%)",
    "점수",
    "만점",
    "환산",
    "누락",
    "시상",
  ];
  const sheets = rows.map((row, i) => [
    c.name,
    row[2] + " 작가님의 결과표",
    row[3] + " · " + row[8] + "점",
    String(row[10]),
    "나에게 온 한 줄 평",
    ...allNotes(c)
      .filter(
        (v) =>
          v.work === scores[i].work &&
          v.by !== c.works.find((w) => w.id === v.work)?.author &&
          !v.invalid &&
          allowedReview(c, v),
      )
      .map(
        (v) =>
          (v.roundLabel ? v.roundLabel + " · " : "") +
          (v.by === "teacher" ? "선생님" : "친구") +
          " · " +
          [v.quote, v.note, v.improve].filter(Boolean).join(" · "),
      ),
  ]);
  const cert = rows
    .filter((a) => a[10])
    .map((a) => [
      "상 장",
      String(a[10]),
      String(a[2]) + " 작가님",
      "「" + a[3] + "」",
      "위 작가는 " +
        c.name +
        "에서\n자신만의 이야기를 정성껏 완성하여\n이 상장을 드립니다.",
      new Date().toLocaleDateString("ko-KR"),
      r.name,
    ]);
  return (
    <div className="stack">
      <h2>{c.name} · 결과 분석</h2>
      <div className="panel stack">
        <div className="between">
          <b>
            학급 평균{" "}
            {round(
              sum(scores.map((x) => x.percent)) / Math.max(scores.length, 1),
            )}
            점
          </b>
          <small>
            심사 누락 {sum(scores.map((x) => x.missing))}건 ·{" "}
            {c.stage < 4 ? "임시 집계" : "확정"}
          </small>
        </div>
        <div className="table">
          <table>
            <thead>
              <tr>
                {columns.map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((x, j) => (
                    <td key={j}>{x}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {c.rubric.map((q, i) => {
          const vals = c.reviews
            .filter(
              (v) =>
                !v.invalid &&
                (v.marks.length === c.rubric.length ||
                  (!q.teacher &&
                    v.marks.length ===
                      c.rubric.filter((z) => !z.teacher).length)) &&
                c.works.find((w) => w.id === v.work)?.author !== v.by,
            )
            .map(
              (v) =>
                v.marks[
                  v.marks.length === c.rubric.length
                    ? i
                    : c.rubric.slice(0, i).filter((z) => !z.teacher).length
                ],
            );
          const pct = round(
            (sum(vals) * 100) / Math.max(1, vals.length * q.max),
          );
          return (
            <div key={i}>
              {q.label} · {pct}% <progress max={100} value={pct} />
            </div>
          );
        })}
        <div className="row">
          <button
            className="primary"
            onClick={() => excel(c.name, [columns, ...rows], allNotes(c), c)}
          >
            <Download size={16} />
            엑셀 성적표
          </button>
          <button
            onClick={() =>
              printPages(c.name, [
                [
                  c.name,
                  ...rows.map(
                    (a) =>
                      a[0] +
                      "위　" +
                      a[1] +
                      " · " +
                      a[3] +
                      "　" +
                      a[8] +
                      "점　" +
                      a[10],
                  ),
                ],
              ])
            }
          >
            전체 결과 PDF
          </button>
          <button onClick={() => printPages(c.name, sheets)}>
            개인 결과표 PDF
          </button>
          <button onClick={() => hwpx(c.name, sheets)}>결과표 HWPX</button>
          <button
            disabled={!cert.length}
            onClick={() => printPages(c.name, cert, "cert")}
          >
            상장 인쇄
          </button>
        </div>
      </div>
    </div>
  );
}
function Book() {
  const [onlyChanged, filterChanges] = state<boolean>(false);
  const { r, msg, send } = useApp();
  const all = r.contests
    .filter((c) => c.stage >= 5 && !c.summaryOnly)
    .flatMap((c) =>
      c.works
        .filter((w) => w.approved)
        .map((w) => ({
          ...w,
          cid: c.id,
          contest: c.name,
          notes: allNotes(c)
            .filter(
              (v) =>
                v.work === w.id && allowedReview(c, v) && v.by !== w.author,
            )
            .map((v) => v.note),
        })),
    );
  const consent = (w: Work) =>
    r.roster.find((s) => s.id === w.author)?.consent === true;
  const [series] = state(() => sessionStorage.getItem("bookSeries"));
  effect(() => {
    sessionStorage.removeItem("bookSeries");
  }, []);
  const [imprint, setImprint] = state(r.name + " 편집위원회"),
    [date, setDate] = state(new Date().toLocaleDateString("ko"));
  const [ids, setIds] = state(
      all
        .filter(
          (w) =>
            consent(w) &&
            (!series ||
              r.contests.find((c) => c.id === w.cid)?.seriesId === series),
        )
        .map((x) => x.id),
    ),
    [order, sort] = state(all.map((w) => w.id)),
    [cover, upload] = state(""),
    [margin, bind] = state(4),
    [title, name] = state(r.name + " 우리들의 이야기"),
    [pre, write] = state("우리 반 작가들의 소중한 이야기를 모았습니다."),
    [size, resize] = state("A4"),
    [skin, tint] = state("밤하늘"),
    [real, toggle] = state(false),
    [notes, note] = state(false);
  const sorted = order.flatMap((k) => all.filter((w) => w.id === k));
  const chosen = sorted.filter((w) => ids.includes(w.id) && consent(w));
  const author = (w: Work) =>
    real ? r.roster.find((s) => s.id === w.author)?.name || w.pen : w.pen;
  const verified = (w: Work) => !!w.proof && w.finalStamp === w.proof;
  const remaining = chosen.filter((w) => !verified(w));
  async function prepare(native: boolean) {
    try {
      if (remaining.length || !chosen.length) return;
      if (
        !(await askFirst(
          chosen.length +
            "편 · " +
            (real ? "명단 이름" : "필명") +
            " · " +
            (notes ? "심사평 포함" : "심사평 제외") +
            " · 표지와 사진, 소개글, 이름의 공개 동의를 확인했나요?",
        ))
      )
        return;
      const latest = await send("read");
      if (
        !latest ||
        chosen.some((w) => {
          const now = latest.room.contests
            .find((c) => c.id === w.cid)
            ?.works.find((x) => x.id === w.id);
          return (
            !now ||
            !verified(now) ||
            now.proof !== w.proof ||
            !latest.room.roster.find((s) => s.id === w.author)?.consent
          );
        })
      )
        return msg("동의나 원고가 바뀌었어요. 검수 상태를 확인하세요.");
      const pages: string[][] = [
          [title, r.name],
          ["여는 글", pre],
        ],
        images = [cover, ""];
      const toc: string[] = [],
        limit = size === "A5" ? 12 : size === "B5" ? 15 : 18;
      const total = Math.ceil(chosen.length / limit);
      for (const w of chosen) {
        const who = r.roster.find((s) => s.id === w.author);
        toc.push(
          pages.length +
            total +
            1 +
            "쪽　" +
            w.title.slice(0, 15) +
            " · " +
            author(w).slice(0, 8),
        );
        const body = [
          w.revision || w.body,
          ...(notes ? ["한 줄 평", ...w.notes] : []),
        ].join("\n");
        const links = [
          ...(r.exhibits?.[w.id]?.art || []),
          w.picture,
          ...(w.photos || []),
          ...(w.paperPhotos || []),
        ].filter(Boolean);
        const wrap = size === "A5" ? 21 : size === "B5" ? 27 : 32;
        const lines = body.split("\n").flatMap((row) =>
          Array.from(
            { length: Math.max(1, Math.ceil(Array.from(row).length / wrap)) },
            (_, i) =>
              Array.from(row)
                .slice(i * wrap, (i + 1) * wrap)
                .join(""),
          ),
        );
        let page = 0;
        do {
          const image = links.shift();
          const chunk = lines.splice(0, image ? 3 : limit);
          pages.push([
            w.title.slice(0, 30) + (page ? " · 계속" : ""),
            w.contest.slice(0, 20) + " · " + author(w),
            ...(!page && who?.bio ? [who.bio] : []),
            chunk.join("\n"),
          ]);
          images.push(
            image
              ? (await request("photo", { code: r.code, picture: image })).photo
              : "",
          );
          page++;
        } while (lines.length || links.length);
      }
      for (let i = 0; i < total; i++) {
        pages.splice(2 + i, 0, [
          "차례",
          ...toc.slice(i * limit, (i + 1) * limit),
        ]);
        images.splice(2 + i, 0, "");
      }
      pages.push([
        "판권지",
        title,
        "글·그림　" + r.name + " 작가들",
        "엮은 이　" + imprint,
        "발행일　" + date,
        "이 책의 글과 그림은 각 작가의 작품입니다.",
        "저자의 동의 없이 외부에 공유하지 마세요.",
      ]);
      images.push("");
      if (native) await hwpx(title, pages, images, size, margin);
      else printPages(title, pages, "book", size, skin, images, margin);
    } catch {
      msg("작품집을 만들지 못했어요. 사진과 연결 상태를 확인하세요.");
    }
  }
  return (
    <div className="split">
      <section className="panel stack">
        <h2>학급 작품집</h2>
        <b>
          전시본과 달라진 원고{" "}
          {
            all.filter(
              (w) => r.exhibits?.[w.id] && r.exhibits[w.id].stamp !== w.proof,
            ).length
          }
          편
        </b>
        <Field label="판권지 · 엮은 이">
          <input
            value={imprint}
            maxLength={80}
            onChange={(e) => setImprint(e.target.value)}
          />
        </Field>
        <Field label="발행일">
          <input
            value={date}
            maxLength={30}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label="학생 표지 그림">
          <input
            type="file"
            accept="image/*"
            onChange={async (e) => {
              try {
                if (e.target.files?.[0]) upload(await jpeg(e.target.files[0]));
              } catch {
                msg("사진 파일을 확인하세요.");
              }
            }}
          />
        </Field>
        <Field label="양면 제본 여백 (mm)">
          <input
            type="number"
            min={0}
            max={12}
            value={margin}
            onChange={(e) => bind(Math.min(12, Math.max(0, +e.target.value)))}
          />
        </Field>
        <Field label="책 제목">
          <input value={title} onChange={(e) => name(e.target.value)} />
        </Field>
        <Field label="여는 글">
          <textarea value={pre} onChange={(e) => write(e.target.value)} />
        </Field>
        <Select value={size} set={resize} items={["A4", "B5", "A5"]} />
        <Select value={skin} set={tint} items={["밤하늘", "들판", "노을"]} />
        <label>
          <input
            type="checkbox"
            checked={real}
            onChange={(e) => toggle(e.target.checked)}
          />{" "}
          필명 대신 명단 이름 사용
        </label>
        <label>
          <input
            type="checkbox"
            checked={notes}
            onChange={(e) => note(e.target.checked)}
          />{" "}
          한 줄 평 싣기
        </label>
        <p>
          학급 관리에서 수록 동의를 확인한 학생의 작품만 실립니다. 표지와
          사진에서 개인정보를 확인하세요.
        </p>
        <button
          onClick={() =>
            setIds(
              Array.from(
                new Set(
                  sorted
                    .filter(consent)
                    .map((w) => sorted.find((x) => x.author === w.author)!.id),
                ),
              ),
            )
          }
        >
          작가마다 한 편씩 고르기
        </button>
        <label>
          <input
            type="checkbox"
            checked={onlyChanged}
            onChange={(e) => filterChanges(e.target.checked)}
          />{" "}
          고친 원고만 보기
        </label>
        <p>
          선택 {chosen.length}편 · 최종 검수 대기 {remaining.length}편 · 보관
          중인 작품도 동의와 검수를 거쳐 수록합니다.
        </p>
        {sorted.map((w, i) =>
          onlyChanged && (!w.revision || w.revision === w.body) ? null : (
            <div className="between item" key={w.id}>
              {r.exhibits?.[w.id]?.nominations?.length ? (
                <b>편집위원 추천 {r.exhibits[w.id].nominations?.length}표</b>
              ) : null}
              {r.publicationLog?.[w.id] && (
                <details>
                  <summary>공개·동의 이력</summary>
                  {r.publicationLog[w.id].map((x, i) => (
                    <p key={i}>
                      {new Date(x.at).toLocaleString("ko")} · {x.event}
                    </p>
                  ))}
                </details>
              )}
              <label>
                <input
                  type="checkbox"
                  disabled={!consent(w)}
                  checked={consent(w) && ids.includes(w.id)}
                  onChange={() =>
                    setIds(
                      ids.includes(w.id)
                        ? ids.filter((k) => k !== w.id)
                        : ids.concat(w.id),
                    )
                  }
                />
                {w.title} · {w.pen} {!consent(w) && "· 동의 미확인"}
              </label>
              <details className="proofread">
                <summary>
                  {verified(w) ? "✓ 최종 검수 완료" : "최종 원고 검수"}
                </summary>
                {(verified(w) || r.exhibits?.[w.id]) && (
                  <ExhibitControls w={w} />
                )}
                <p>
                  {w.contest} · {r.roster.find((s) => s.id === w.author)?.name}{" "}
                  · 소개글{" "}
                  {r.roster.find((s) => s.id === w.author)?.bio || "없음"}
                </p>
                {w.revision && w.revision !== w.body && (
                  <details>
                    <summary>고치기 전 원문</summary>
                    <article>{w.body}</article>
                  </details>
                )}
                <article>{w.revision || w.body}</article>
                <Gallery w={w} />
                {w.notes.map((v, i) => (
                  <p key={i}>{v}</p>
                ))}
                <button
                  disabled={!consent(w)}
                  onClick={async () => {
                    if (
                      await askFirst(
                        verified(w)
                          ? "검수를 취소하면 기존 전시도 내려갑니다. 계속할까요?"
                          : "원고와 소개글, 이름, 사진, 심사평을 확인하셨나요?",
                      )
                    )
                      send("proof", {
                        cid: w.cid,
                        work: w.id,
                        proof: w.proof,
                        cancel: verified(w),
                      });
                  }}
                >
                  {verified(w) ? "검수 취소" : "검수 확인"}
                </button>
              </details>
              <div className="row">
                {[-1, 1].map((d) => (
                  <button
                    disabled={!order[i + d]}
                    key={d}
                    onClick={() => {
                      const next = order.slice();
                      next.splice(i, 1);
                      next.splice(i + d, 0, w.id);
                      sort(next);
                    }}
                  >
                    {d === 1 ? "아래" : "위"}
                  </button>
                ))}
              </div>
            </div>
          ),
        )}
      </section>
      <section className="stack">
        <div className={"cover cover" + skin}>
          <Feather size={55} />
          <h2>{title}</h2>
          {cover && <img src={cover} alt="표지 그림" className="photo" />}
          {r.name}
        </div>
        <button
          className="primary"
          disabled={!chosen.length || !!remaining.length}
          onClick={() => prepare(false)}
        >
          작품집 PDF · 인쇄
        </button>
        <button
          disabled={!chosen.length || !!remaining.length}
          onClick={() => prepare(true)}
        >
          작품집 HWPX
        </button>
      </section>
    </div>
  );
}

function StudentTools() {
  const { r, c, send, id, pick } = useApp(),
    s = c?.signals?.[id] || {};
  if (!c || c.stored || !c.stage) return r.notice ? <p>{r.notice}</p> : null;
  return (
    <div className="toolbar">
      {r.notice && <b role="status">전체 공지 · {r.notice}</b>}
      {c?.bulletin && <b role="alert">{c.bulletin}</b>}
      {r.today && r.today !== c.id && (
        <button onClick={() => pick(r.today!, "student")}>
          오늘의 수업으로 이동
        </button>
      )}
      {s.message && <span>선생님 말씀 · {s.message}</span>}
      {((s.message && !s.readAt) || (c?.bulletin && !s.noticeRead)) && (
        <button
          onClick={() =>
            send("ack", { message: s.message, notice: c.bulletin })
          }
        >
          안내 읽었어요
        </button>
      )}
      <button
        className="soft"
        onClick={async () => {
          const text = s.help
            ? ""
            : await askText("도움이 필요한 내용을 적어 주세요.", "도와주세요");
          if (text !== null) send("help", { text });
        }}
      >
        {s.help ? "도움 요청 취소" : "손들기 · 도움 요청"}
      </button>
    </div>
  );
}
function LivePanel() {
  const { c, r, send, go, pane } = useApp();
  effect(() => {
    if (pane === "help") {
      choose("도움 요청");
      requestAnimationFrame(() =>
        document.querySelector(".live")?.scrollIntoView({ block: "start" }),
      );
    }
  }, [pane]);
  const [filter, choose] = state("전체"),
    [person, pick] = state(""),
    [mask, protect] = state(
      () => sessionStorage.getItem("screenSafe") === "yes",
    );
  const rows = r.roster.map((p, i) => {
    const s: typeof p = {
      ...p,
      help: undefined,
      message: undefined,
      ...c.signals?.[p.id],
    };
    const w = c.works.find((x) => x.author === s.id),
      tasks = c.tasks[s.id] || [],
      done = tasks.filter((k) =>
        c.reviews.some((v) => v.by === s.id && !v.invalid && v.work === k),
      ).length;
    const age = s.seen ? Math.floor((Date.now() - s.seen) / 60000) : null;
    const tag =
      s.leftAt && !s.absent
        ? "접속 종료"
        : s.absent
          ? "결석"
          : s.help
            ? "도움 요청"
            : age === null
              ? "미접속"
              : age >= 3
                ? "접속 끊김"
                : c.stage >= 2 && tasks.length
                  ? done === tasks.length
                    ? "심사 완료"
                    : "심사 중"
                  : w?.submitted
                    ? "제출 완료"
                    : w?.activity && Date.now() - w.activity > 180000
                      ? "입력 멈춤"
                      : w
                        ? "작성 중"
                        : "입장";
    return { s, w, tag, age, tasks, done, i };
  });
  const active = rows.filter((x) => !x.s.absent);
  const focus = rows.find((x) => x.s.id === person),
    sid = focus?.s.id;
  async function ask(action, label, value = "") {
    const text = await askText(label, value);
    if (text !== null) send(action, { sid, text });
  }
  const todo = Object.values(c.tasks).flat().length,
    done = sum(rows.map((x) => x.done));
  const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);
  const shown = rows.filter(
    (x) =>
      filter === "전체" ||
      x.tag === filter ||
      (filter === "도움 요청" && !!x.s.help) ||
      (filter === "미제출" && !x.s.absent && !x.w?.submitted) ||
      (filter === "미완료" && x.tasks.length > x.done),
  );
  return (
    <section className={"panel live" + (mask ? " masked" : "")}>
      {mask && (
        <p className="hint">
          이름 가림 유지 중 · 상세 관리로 돌아가려면 화면 공유를 멈추고 ‘교사용
          화면’을 누르세요.
        </p>
      )}
      <div className="between">
        <h3>
          수업 현황{" "}
          <small>
            접속 {active.filter((x) => x.age !== null && x.age < 3).length} /{" "}
            {active.length}명
          </small>
        </h3>
        <div className="row">
          <button
            onClick={() =>
              ask("notice", "이 수업 공지 · 비우면 해제", c.bulletin)
            }
          >
            수업 공지
          </button>
          <button
            onClick={() =>
              ask("roomNotice", "모든 수업에 유지할 학급 공지", r.notice)
            }
          >
            학급 공지
          </button>
          <button
            onClick={async () => {
              if (
                mask &&
                !(await askFirst(
                  "학생 이름과 원고를 다시 보려면 화면 공유를 중지해 주세요. 교사용 화면을 열까요?",
                ))
              )
                return;
              pick("");
              sessionStorage.setItem("screenSafe", mask ? "no" : "yes");
              protect(!mask);
            }}
          >
            {mask ? "교사용 화면" : "이름 가리기"}
          </button>
          <button className="soft" onClick={() => go("board")}>
            화면 공유
          </button>
        </div>
      </div>
      {r.notice && <p>{r.notice}</p>}
      {c.bulletin && (
        <p>
          {c.bulletin} · 읽음{" "}
          {Object.values(c.signals || {}).filter((v) => v.noticeRead).length}명
        </p>
      )}
      {!mask && (
        <details>
          <summary>이 수업 안내 및 도움 기록</summary>
          {c.messages?.map((x, i) => (
            <p key={i}>
              {new Date(x.at).toLocaleString("ko")} ·{" "}
              {r.roster.find((s) => s.id === x.sid)?.name}{" "}
              {
                {
                  help: "손들기",
                  resolve: "도움 완료",
                  direct: "개별 안내",
                  notice: "공지",
                }[x.kind]
              }{" "}
              · {x.text || "해제"}
            </p>
          ))}
        </details>
      )}
      <div className="cols">
        {[
          ["제출", active.filter((x) => x.w?.submitted).length, active.length],
          ["심사", done, todo],
        ].map(([label, n, d]) => (
          <label key={label}>
            {label} {n}/{d} · {pct(n, d)}%{" "}
            <progress max={100} value={pct(n, d)} />
          </label>
        ))}
      </div>
      <div className="row filters">
        {[
          "전체",
          "미접속",
          "미제출",
          "도움 요청",
          "입력 멈춤",
          "미완료",
          "결석",
        ].map((k) => (
          <button
            key={k}
            onClick={() => choose(k)}
            className={filter === k ? "dark" : "bare"}
          >
            {k}
            {k === "도움 요청" && " " + rows.filter((x) => x.s.help).length}
          </button>
        ))}
      </div>
      <div className="seats">
        {shown.map(({ s, tag, age, w, tasks, done, i }) => (
          <button
            key={s.id}
            className={
              s.help
                ? "signal"
                : s.absent || age === null
                  ? "out"
                  : w?.submitted
                    ? "complete"
                    : "doing"
            }
            disabled={mask}
            onClick={() => pick(person === s.id ? "" : s.id)}
          >
            <b>{mask ? i + 1 + "번" : s.name}</b>
            <span>{tag}</span>
            <small>
              {w?.activity
                ? "저장 " +
                  new Date(w.activity).toLocaleTimeString("ko", {
                    hour12: false,
                    hour: "2-digit",
                    minute: "2-digit",
                  }) +
                  " · "
                : ""}
              {units(w?.body || "").chars}자 ·{" "}
              {tasks.length
                ? done + "/" + tasks.length + "편"
                : age === null
                  ? "—"
                  : age < 1
                    ? "방금"
                    : age + "분 전"}
            </small>
          </button>
        ))}
      </div>
      {!shown.length && <p>해당하는 학생이 없습니다.</p>}
      {focus && !mask && (
        <div className="hint stack">
          <div className="between">
            <b>
              {focus.s.name} · {focus.s.device || "기기 미확인"} ·{" "}
              {focus.s.seen
                ? new Date(focus.s.seen).toLocaleTimeString("ko")
                : "접속 전"}
            </b>
            <button onClick={() => pick("")}>닫기</button>
          </div>
          {focus.s.help && (
            <b>
              도움 요청 · {focus.s.help}{" "}
              {focus.s.helpAt &&
                new Date(focus.s.helpAt).toLocaleTimeString("ko")}
            </b>
          )}
          {focus.s.message && (
            <small>
              {focus.s.message} · {focus.s.readAt ? "읽음" : "아직 읽지 않음"}
            </small>
          )}
          {focus.w && (
            <details>
              <summary>{focus.w.title || "작성 중"} · 초안 확인</summary>
              <article>{focus.w.body}</article>
              <Gallery w={focus.w} />
            </details>
          )}
          <div className="row">
            <button
              onClick={() =>
                ask("direct", "개별 안내 · 비우면 해제", focus.s.message)
              }
            >
              개별 안내
            </button>
            {focus.s.help && (
              <button onClick={() => send("resolve", { sid })}>
                도움 완료
              </button>
            )}
            {c.stage === 1 && (
              <button onClick={() => send("extend", { sid })}>
                개인 +5분 · {(c.extraTime?.[sid!] || 0) / 60}분 추가됨
              </button>
            )}
            {[1, 2, 3].includes(c.stage) &&
              !focus.w?.submitted &&
              !c.finalists && (
                <button
                  onClick={async () => {
                    const minutes = c.late?.includes(sid!)
                      ? "10"
                      : await askText("추가 제출 허용 시간 (1~120분)", "10");
                    if (minutes) send("late", { sid, minutes: +minutes });
                  }}
                >
                  {c.late?.includes(sid!) ? "추가 제출 취소" : "추가 제출 허용"}
                </button>
              )}
            <button
              onClick={async () => {
                if (
                  await askFirst(
                    "출결을 변경할까요? 상호 심사 중에는 남은 심사를 조정합니다.",
                  )
                )
                  send("roster", { sid, op: "absent" });
              }}
            >
              {focus.s.absent ? "복귀" : "결석 · 조퇴"}
            </button>
            <button onClick={() => send("disconnect", { sid })}>
              접속 종료
            </button>
            <button onClick={() => ask("observe", "오늘의 수업 관찰 기록")}>
              관찰 기록
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
function ReviewAudit() {
  const { c, r, send, msg } = useApp();
  const [reader, setReader] = state(""),
    [work, setWork] = state(""),
    [group, setGroup] = state("검토 대기"),
    [page, turn] = state(0),
    [marked, mark] = state<string[]>([]),
    [seen, read] = state<string[]>([]);
  effect(() => {
    mark([]);
  }, [reader, group, work]);
  const pool = allNotes(c).filter((v) => v.by !== "teacher");
  const id = (v: any) =>
    JSON.stringify([v.roundLabel, v.by, v.work, v.note, v.improve, v.quote]);
  const review = (v: any) => reviewGroup(c, v);
  const queue = pool.filter(
    (v) =>
      (!reader || reader === v.by) &&
      (!work || work === v.work) &&
      (group === "전체" ||
        group === review(v) ||
        (group === "검토 대기" &&
          review(v) !== "자기 평가" &&
          (v.report ||
            v.request ||
            (!v.locked &&
              !v.approved &&
              (c.approveNotes ||
                !!v.flag ||
                v.hidden ||
                review(v) === "확인 권장"))))),
  );
  queue.sort((x, y) => {
    const priority = (v: any) =>
      v.report
        ? 0
        : review(v) === "우선 확인"
          ? 1
          : review(v) === "확인 권장"
            ? 2
            : v.request
              ? 3
              : 4;
    return priority(x) - priority(y);
  });
  function focusReview(dir: number) {
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".audit5"));
    const i = cards.indexOf(document.activeElement as HTMLElement);
    const card = cards[Math.min(cards.length - 1, Math.max(0, i + dir))];
    card?.focus();
    card?.scrollIntoView({ block: "center" });
  }
  const pages = Math.max(1, Math.ceil(queue.length / 16)),
    index = Math.min(page, pages - 1);
  const safe = queue.filter((v) => review(v) === "일반" && !v.approved);
  const visible = queue
    .slice(index * 16, index * 16 + 16)
    .filter((x) => safe.includes(x));
  const checked = safe.filter((v) => marked.includes(id(v)));
  const unread = checked.filter((v) => !seen.includes(id(v))).length;
  const { need, gaps } = checkStage(c);
  return (
    <details
      className="panel audit"
      open
      onKeyDown={(e) => {
        if (
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          !(e.target as Element).matches(".audit5")
        )
          return;
        if (["j", "k", "ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          focusReview(["j", "ArrowDown"].includes(e.key) ? 1 : -1);
        }
      }}
    >
      <summary>
        심사 점검 · 승인 대기 및 신고 {need.length}건 · 공개 평 부족{" "}
        {gaps.length}편
      </summary>
      <ReaderStats c={c} r={r} />
      <div className="stack">
        <div className="row">
          <b>신고부터 확인 · {queue.length}건</b>
          {!!queue.length && (
            <button onClick={() => focusReview(1)}>첫 심사평 보기</button>
          )}
          <small>심사평을 선택한 뒤 ↑ ↓ 로 이동</small>
        </div>
        <div className="row">
          {[
            "검토 대기",
            "우선 확인",
            "확인 권장",
            "일반",
            "자기 평가",
            "전체",
          ].map((g) => (
            <button
              key={g}
              className={g === group ? "dark" : ""}
              onClick={() => {
                setGroup(g);
                turn(0);
              }}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="cols">
          <select
            aria-label="심사자별"
            value={reader}
            onChange={(e) => {
              setReader(e.target.value);
              turn(0);
            }}
          >
            <option value="">전체 심사자</option>
            {r.roster.map((s) => {
              const a = pool
                  .filter((v) => v.by === s.id && !v.invalid && v.marks.length)
                  .map((v) => v.points),
                avg = sum(a) / Math.max(a.length, 1);
              return (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {!!a.length &&
                    " · " +
                      a.length +
                      "건 · 평균 " +
                      round(avg) +
                      "점 · 표준편차 " +
                      round(
                        Math.sqrt(sum(a.map((n) => (n - avg) ** 2)) / a.length),
                      )}
                </option>
              );
            })}
          </select>
          <select
            aria-label="작품별"
            value={work}
            onChange={(e) => {
              setWork(e.target.value);
              turn(0);
            }}
          >
            <option value="">전체 작품</option>
            {c.works
              .filter((w) => w.approved)
              .map((w) => (
                <option value={w.id} key={w.id}>
                  {w.title} · 공개{" "}
                  {
                    pool.filter(
                      (v) =>
                        v.work === w.id &&
                        v.by !== w.author &&
                        allowedReview(c, v),
                    ).length
                  }
                  건
                </option>
              ))}
          </select>
        </div>
        {!!gaps.length && (
          <details>
            <summary>친구 평이 부족한 작품</summary>
            <div className="row">
              {gaps.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    setWork(w.id);
                    setGroup("전체");
                    setReader("");
                    turn(0);
                  }}
                >
                  {w.title}
                </button>
              ))}
            </div>
          </details>
        )}
        <div className="row">
          <b>{queue.length}건</b>
          <button
            onClick={() => mark(visible.map(id))}
            disabled={!visible.length}
          >
            이 페이지 일반 평 {visible.length}건 선택
          </button>
          <button
            onClick={() => read([...new Set([...seen, ...visible.map(id)])])}
          >
            이 페이지 검토 완료
          </button>
          <button
            onClick={() => mark(safe.map(id).filter((k) => seen.includes(k)))}
          >
            검토한 평만 선택
          </button>
          <button
            onClick={async () => {
              if (
                await askFirst(
                  "다른 페이지까지 포함해 일반 평 " +
                    safe.length +
                    "건을 선택할까요?",
                )
              )
                mark(safe.map(id));
            }}
          >
            모든 페이지 선택
          </button>
          <button onClick={() => mark([])}>선택 해제</button>
          {!!checked.length && (
            <details>
              <summary>승인 전 미리보기 · 미확인 {unread}건</summary>
              {checked.map((v) => (
                <p key={id(v)}>
                  {v.quote} · {v.note} {v.improve}
                </p>
              ))}
            </details>
          )}
          {c.batch &&
            c.batch.stage === c.stage &&
            Date.now() - c.batch.at <= 300000 && (
              <button onClick={() => send("undoBatch", { batch: c.batch!.id })}>
                방금 승인한 {c.batch.count}건 취소 · 5분 이내
              </button>
            )}
          <button
            className="primary"
            disabled={!checked.length}
            onClick={async () => {
              if (
                !(await askFirst(
                  "미확인 " +
                    unread +
                    "건 포함 · 선택한 일반 평 " +
                    checked.length +
                    "건을 검토했나요? 승인하면 결과 공개 때 학생에게 보입니다.",
                ))
              )
                return;
              if (
                await send("publishBatch", {
                  refs: checked.map((v) => [
                    v.by,
                    v.work,
                    v.roundLabel === "예선",
                    v.note,
                    v.improve || "",
                    v.quote || "",
                  ]),
                })
              ) {
                mark([]);
                msg("선택한 의견을 승인했습니다.");
              }
            }}
          >
            선택 승인 · {checked.length}건
          </button>
        </div>
        {queue.slice(index * 16, index * 16 + 16).map((v) => {
          const qual = v.roundLabel === "예선",
            ref = { work: v.work, by: v.by, qual },
            act = (o: any) => send("moderate", { ...ref, ...o });
          return (
            <div
              key={id(v)}
              className="item stack audit5"
              data-priority={v.report ? "신고" : review(v)}
              tabIndex={0}
            >
              <details>
                <summary>작품 원문 보기</summary>
                <article>
                  {c.works.find((w) => w.id === v.work)?.body ||
                    "종이 또는 사진 작품"}
                </article>
              </details>
              <b>
                {safe.includes(v) && (
                  <input
                    type="checkbox"
                    aria-label="일반 평 선택"
                    checked={marked.includes(id(v))}
                    onChange={(e) =>
                      mark(
                        e.target.checked
                          ? [...marked, id(v)]
                          : marked.filter((k) => k !== id(v)),
                      )
                    }
                  />
                )}
                {v.roundLabel} {r.roster.find((s) => s.id === v.by)?.name} →{" "}
                {c.works.find((w) => w.id === v.work)?.title} · {review(v)}{" "}
                {v.marks.length ? v.points + "점" : ""}{" "}
                {v.approved && !v.hidden ? " · 승인" : ""}{" "}
                {v.locked && "· 잠금"} {v.hidden && "· 숨김"}
              </b>
              <small>
                {v.flag} {v.report && "신고 · " + v.report}{" "}
                {v.request && "수정 요청 · " + v.request}
                {!v.invalid && (
                  <label>
                    심사평 지도
                    <select
                      value={v.quality || ""}
                      onChange={(e) =>
                        send("quality", {
                          work: v.work,
                          by: v.by,
                          qual: c.preliminary?.includes(v),
                          value: e.target.value,
                        })
                      }
                    >
                      <option value="">평가 전</option>
                      <option>근거가 뚜렷해요</option>
                      <option>구체적으로 썼어요</option>
                      <option>예를 더 들어 보세요</option>
                    </select>
                  </label>
                )}
              </small>
              <p>
                {v.quote} {v.note} {v.improve}
              </p>
              {!!v.history?.length && (
                <details>
                  <summary>수정 이력</summary>
                  {v.history.map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                </details>
              )}
              <div className="row">
                <button
                  onClick={() => act({ publish: true })}
                  disabled={v.invalid}
                >
                  승인 · 공개
                </button>
                <button onClick={() => act({ hide: true })}>
                  {v.hidden ? "숨김 해제" : "숨김"}
                </button>
                {v.report && (
                  <button onClick={() => act({ resolve: true })}>
                    신고 처리 · 계속 숨김
                  </button>
                )}
                {!qual && c.stage < 4 && (
                  <button onClick={() => act({})}>
                    {v.invalid ? "점수 복원" : "점수 제외"}
                  </button>
                )}
                {!qual && c.stage === 2 && (
                  <>
                    <button onClick={() => act({ unlock: true })}>
                      수정 허용
                    </button>
                    <button
                      onClick={async () => {
                        const text = await askText("학생에게 전달할 수정 사유");
                        if (text) act({ rewrite: text });
                      }}
                    >
                      수정 요청
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
        {pages > 1 && (
          <div className="row">
            <button disabled={!index} onClick={() => turn(index - 1)}>
              이전
            </button>
            {index + 1} / {pages}
            <button
              disabled={index === pages - 1}
              onClick={() => turn(index + 1)}
            >
              다음
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
function Estimate({ o, r, pace }: { o: Options; r: Room; pace: number }) {
  const n = r.roster.filter((x) => !x.absent).length;
  const count =
    o.judging === judging[4]
      ? 0
      : Math.min(n - 1, o.judging === judging[2] ? o.count : n - 1) +
        (o.self ? 1 : 0);
  const total = o.judging === judging[3] ? o.judges.length : n;
  return (
    <div className="hint">
      <b>
        한 명당 {Math.max(0, count)}편 · 약{" "}
        {Math.ceil((Math.max(0, count) * pace) / 60)}분
      </b>
      <p>
        접수 예상 {n}명 · 작품당 약 {round((count * total) / Math.max(n, 1))}회
        평가 · 편당 {pace}초 기준
      </p>
      {o.format === "예선·결선" &&
        "예선 상위 1/3을 전원이 다시 심사합니다. 최소 3편이 필요합니다."}
      {!!o.limit && o.limit * o.prompts.length < n && (
        <b>글감 정원이 부족합니다. 정원을 늘려 주세요.</b>
      )}
    </div>
  );
}
function AwardLab() {
  const { r, c, send } = useApp();
  const list = r.roster
    .map((s) => {
      const w = c.works.find((w) => w.author === s.id && w.approved);
      const prev = r.contests.find(
        (x) =>
          x.created < c.created &&
          x.stage >= 4 &&
          x.kind === c.kind &&
          x.works.some((a) => a.author === s.id),
      );
      const before = prev?.ranks.find(
        (row) => row.work === prev.works.find((a) => a.author === s.id)?.id,
      );
      const delta = before
        ? (c.ranks.find((x) => x.work === w?.id)?.percent || 0) - before.percent
        : 0;
      const reviews = c.reviews.filter(
        (v) => v.by === s.id && !v.invalid && !v.hidden && !v.report,
      );
      return {
        s,
        w,
        delta,
        count: reviews.length,
        votes: Object.values(c.votes || {}).filter((x) => x === w?.id).length,
        notes: reviews.filter((v) => v.quote && v.note.length > 10 && v.improve)
          .length,
      };
    })
    .filter((x) => x.w);
  return (
    <details className="panel">
      <summary>활동 기록으로 특별상 추천 · {r.unit} 보상</summary>
      <p>
        대회 점수와 별도로 한 명당 특별상 하나를 줄 수 있어요. 수상 1건에{" "}
        {c.reward}
        {r.unit}을 더합니다.
      </p>
      {list.map(({ s, w, delta, count, votes, notes }) => (
        <div className="item between" key={s.id}>
          <span>
            {s.name} · {w?.pen}
            <small>
              {" "}
              {delta > 0 && "성장 +" + round(delta) + "점 · "}심사 {count}편 ·
              구체적 피드백 {notes}건 · 추천 {votes}표
            </small>
          </span>
          <Select
            items={[
              "선택 안 함",
              "성장상",
              "최고의 한 줄 평상",
              "성실 심사위원상",
              "친구들이 뽑은 명문장상",
              "고쳐쓰기 노력상",
            ]}
            value={c.awardsExtra?.[s.id] || "선택 안 함"}
            set={(v) =>
              send("extraAward", {
                sid: s.id,
                value: v === "선택 안 함" ? "" : v,
              })
            }
          />
          <button
            onClick={() =>
              send("extraAward", {
                sid: s.id,
                value:
                  delta > 0
                    ? "성장상"
                    : notes
                      ? "최고의 한 줄 평상"
                      : votes
                        ? "친구들이 뽑은 명문장상"
                        : w?.revision && w.revision !== w.body
                          ? "고쳐쓰기 노력상"
                          : count
                            ? "성실 심사위원상"
                            : "",
              })
            }
          >
            추천 적용
          </button>
        </div>
      ))}
    </details>
  );
}
function Gallery({ w }: { w: Work }) {
  return (
    <>
      {!!w.paperPhotos?.length && (
        <div>
          <b>종이 원고</b>
          {w.paperPhotos.map((p) => (
            <Photo key={p} picture={p} />
          ))}
        </div>
      )}
      {[w.picture, ...(w.photos || [])].filter(Boolean).map((p) => (
        <Photo key={p} picture={p} />
      ))}
    </>
  );
}
function useNotebook(work: string, initial: any) {
  const { r, c, id, send, guard, vault } = useApp();
  const key = [
    "wf",
    r.code,
    c.id,
    id,
    c.finalists ? "final" : "first",
    work,
  ].join("-");
  const remote = c.scratch?.[id + "/" + work];
  const [data, put] = state<any>({ ...initial, ...remote?.value }),
    [status, info] = state(remote ? "자동 저장본 복원" : "");
  const dirty = useRef(false),
    latest = useRef<any>(null),
    ongoing = useRef(Promise.resolve<any>(null)),
    finished = useRef(false);
  effect(() => {
    let active = true;
    readLocal(key, vault)
      .then((x) => {
        if (active && x && !dirty.current && (!remote || x.at >= remote.at)) {
          put(x.value);
          latest.current = x;
          dirty.current = true;
          info("기기 저장본 복원");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [key]);
  function patch(p: any) {
    const value = { ...data, ...p },
      obj = { at: Date.now(), value };
    latest.current = obj;
    dirty.current = true;
    put(value);
    info("기기에 임시 저장");
    saveLocal(key, obj, vault).catch(() =>
      info("기기 저장 공간을 확인하세요."),
    );
  }
  function sync() {
    const obj = latest.current;
    if (finished.current || !dirty.current || !obj || !navigator.onLine) return;
    ongoing.current = ongoing.current.then(async () => {
      if (finished.current || obj !== latest.current) return;
      const d = await send("scratch", { work, value: obj.value });
      if (d && obj === latest.current) {
        dirty.current = false;
        info("자동 저장 · " + new Date().toLocaleTimeString("ko"));
      }
    });
  }
  effect(() => {
    const t = setTimeout(sync, 1400);
    const retry = setInterval(sync, 18000);
    window.addEventListener("online", sync);
    return () => {
      clearTimeout(t);
      clearInterval(retry);
      window.removeEventListener("online", sync);
    };
  }, [data]);
  effect(() => {
    const flush = async () => {
      if (!dirty.current || finished.current) return true;
      sync();
      await ongoing.current;
      return !dirty.current;
    };
    guard.current = flush;
    return () => {
      if (guard.current === flush) guard.current = null;
    };
  }, [key, c.stage]);
  async function commit(action: string, payload: any) {
    finished.current = true;
    await ongoing.current;
    const result = await send(action, payload);
    if (result) {
      if (action === "reflect") finished.current = false;
      await dropLocal(key).catch(() => {});
      dirty.current = false;
      info("저장 완료");
    } else finished.current = false;
    return result;
  }
  return {
    data,
    patch,
    status,
    commit,
    dirty,
    saveDraft: () => {
      patch({});
      sync();
    },
  };
}

function Portfolio({ rows, student: s, period }: any) {
  const notes = (s.observations || [])
    .filter((x) => period === "전체" || (x.term || "미지정") === period)
    .map(
      (x) =>
        (x.at ? new Date(x.at).toLocaleDateString("ko") : "") +
        " " +
        x.term +
        " · " +
        x.text,
    );
  const { r, id, send } = useApp();
  const months: Record<string, number> = {},
    skills: Record<string, number[]> = {},
    opinions: string[] = [],
    plus: string[] = [],
    genres: Record<string, number[]> = {};
  for (const { t, w, a } of rows) {
    const m = new Date(
      t.created || w.activity || Date.now(),
    ).toLocaleDateString("ko", { year: "numeric", month: "long" });
    months[m] =
      (months[m] || 0) + (w.totals?.chars ?? units(w.revision || w.body).chars);
    if (!friendly(t)) (genres[titles[t.kind]] ??= []).push(a.percent);
    const reviews = allNotes(t).filter((v) =>
      id === "teacher"
        ? v.work === w.id && v.by !== s.id && !v.invalid
        : ["peer", "teacher"].includes(v.by),
    );
    for (const v of reviews) {
      if (id !== "teacher" || allowedReview(t, v)) {
        if (v.improve) opinions.push(v.improve);
        if (v.note) plus.push(v.note);
      }
      const rubric =
        v.by === "teacher" ? t.rubric : t.rubric.filter((x) => !x.teacher);
      if (rubric.length === v.marks.length)
        rubric.forEach((row, i) =>
          (skills[row.label] ??= []).push((v.marks[i] / row.max) * 100),
        );
    }
  }
  const avg = (v: number[]) => round(sum(v) / v.length);
  const timeline: Record<string, number[]> = {};
  for (const { t, w } of rows) {
    const entries = allNotes(t).filter((v) =>
      id === "teacher"
        ? v.work === w.id && v.by !== s.id && !v.invalid
        : ["teacher", "peer"].includes(v.by),
    );
    for (const row of t.rubric) {
      const points = entries.flatMap((v) => {
        const labels =
            v.by === "teacher" ? t.rubric : t.rubric.filter((x) => !x.teacher),
          index = labels.indexOf(row);
        return index >= 0 && labels.length === v.marks.length
          ? [(100 * v.marks[index]) / row.max]
          : [];
      });
      if (points.length) (timeline[row.label] ??= []).push(avg(points));
    }
  }
  const grouped = Object.entries({ ...skills, ...genres }).sort(
    (a, b) => avg(b[1]) - avg(a[1]),
  );
  const growth = growthRecord(rows);
  const report = [
    s.name + " 작가의 성장 기록",
    ...growth,
    s.bio || "",
    ...Object.entries(months).map(([m, n]) => m + " · " + n + "자"),
    ...grouped.map(([q, v]) => q + " · " + avg(v) + "%"),
    "기억할 칭찬",
    ...plus.slice(-5),
    "다음 글에서 바꿀 점",
    ...opinions.slice(-5),
    "다음 목표 · " + (s.goalText || "미정"),
    ...(s.observations ? notes : [s.observed || ""]),
  ];
  const reviews = rows.reduce(
    (a, x) =>
      a +
      (x.w.totals?.reviews ??
        allNotes(x.t).filter((v) => v.by === s.id && !v.invalid).length),
    0,
  );
  return (
    <div className="stack">
      <b>
        {rows.length >= 5
          ? "책을 엮는 작가"
          : rows.length >= 2
            ? "이야기 작가"
            : "새싹 작가"}{" "}
        · {reviews >= 5 ? "꼼꼼한 독자" : "독자 도전 중"}{" "}
        {rows.some((x) => x.w.revision && x.w.revision !== x.w.body) &&
          "· 퇴고 달인"}
      </b>
      <div className="hint">
        <Analytics {...{ rows, s, r, id }} />
        <GrowthChart rows={rows} />
        {growth.map((x) => (
          <p key={x}>{x}</p>
        ))}
        {Object.keys(genres).length > 0 && (
          <b>
            평균 점수가 높은 갈래 ·{" "}
            {Object.entries(genres).sort((a, b) => avg(b[1]) - avg(a[1]))[0][0]}
          </b>
        )}
      </div>
      {s.goalText && <p className="hint">다음 목표 · {s.goalText}</p>}
      {!!notes.length && (
        <details>
          <summary>교사 관찰 기록 {notes.length}건</summary>
          {notes.map((v, i) => (
            <p className="item" key={i}>
              {v}
            </p>
          ))}
        </details>
      )}
      {rows.some((x) => x.t.summaryOnly) && (
        <small>
          보관함의 분량과 점수도 포함합니다. 원고와 전체 평은 보관 해제 후 볼 수
          있어요.
        </small>
      )}
      {rows
        .filter((x) => x.w.revision && x.w.body !== x.w.revision)
        .map(({ t, w }) => (
          <details key={w.id}>
            <summary>{w.title} · 초고와 최종 원고 비교</summary>
            <div className="compare">
              <article>{w.body}</article>
              <article>{w.revision}</article>
            </div>
          </details>
        ))}
      {Object.entries(months).map(([m, n]) => (
        <span key={m}>
          {m} · {n}자 /{" "}
          {sum(
            rows
              .filter(
                (x) =>
                  new Date(x.t.created).toLocaleDateString("ko", {
                    year: "numeric",
                    month: "long",
                  }) === m,
              )
              .map(
                (x) =>
                  x.w.totals?.lines ?? units(x.w.revision || x.w.body).lines,
              ),
          )}
          문장{" "}
          <progress value={n} max={Math.max(1, ...Object.values(months))} />
        </span>
      ))}
      {grouped.map(([q, v]) => (
        <span key={q}>
          {q} · {avg(v)}% <progress max={100} value={avg(v)} />
        </span>
      ))}
      <details>
        <summary>항목별 성장 · 대회 순서</summary>
        {Object.entries(timeline).map(([k, v]) => (
          <div className="item" key={k}>
            {k} · {v.join(" → ")}%
            <div className="growth">
              {v.map((n, i) => (
                <span
                  key={i}
                  title={n + "%"}
                  style={{ height: Math.max(2, n) + "%" }}
                />
              ))}
            </div>
          </div>
        ))}
      </details>
      <details>
        <summary>받은 칭찬과 조언</summary>
        {[...plus, ...opinions].map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </details>
      <div className="row">
        {id === "teacher" && (
          <button
            onClick={async () => {
              const text = await askText(
                "관찰 기록 · 상담 보고서에 포함됩니다.",
                "",
              );
              if (text !== null) requestObservation(text);
            }}
          >
            관찰 기록 작성
          </button>
        )}
        {!!rows.length && (
          <>
            <button onClick={() => printPages("성장 상담", [report])}>
              성장 상담 보고서
            </button>
            <button
              onClick={async () => {
                try {
                  const sections: string[][] = [
                      [s.name + " 작가의 이야기", s.bio || ""],
                    ],
                    images = [""];
                  if (rows.every((x) => x.t.summaryOnly))
                    return await inform(
                      "원고를 포함하려면 보관을 먼저 해제하세요.",
                    );
                  for (const { w } of rows.filter((x) => !x.t.summaryOnly)) {
                    const photos = [
                      w.picture,
                      ...(w.photos || []),
                      ...(w.paperPhotos || []),
                    ].filter(Boolean);
                    sections.push([
                      w.title,
                      "초고",
                      w.body,
                      "고쳐 쓴 글",
                      w.revision || w.body,
                    ]);
                    images.push("");
                    for (const picture of photos) {
                      sections.push([w.title, "손글씨와 그림"]);
                      images.push(
                        (await request("photo", { code: r.code, picture }))
                          .photo,
                      );
                    }
                  }
                  printPages(
                    "개인 작품집",
                    sections,
                    "book",
                    "A4",
                    "밤하늘",
                    images,
                  );
                } catch {
                  await inform(
                    "사진을 불러오지 못했습니다. 다시 시도해 주세요.",
                  );
                }
              }}
            >
              개인 작품집
            </button>
          </>
        )}
      </div>
    </div>
  );
  function requestObservation(text) {
    send("observe", {
      sid: s.id,
      text,
      term: period === "전체" ? rows.at(-1)?.t.term : period,
    });
  }
}

function WritingCoach({ c, v, plan }: any) {
  const [idx, choose] = state(0),
    [done, finish] = state<string[]>([]);
  const count = units(v.body).chars;
  const q = lessons[c.kind];
  const starters = [
    ["그날 아침에는 평소와 달리…", "나는 아직도 그날을 기억한다."],
    ["둘을 나란히 놓고 보면…", "자세히 살펴보면…"],
    ["교실 문이 벌컥 열렸다.", "(조용히 다가서며) 혹시…"],
    ["그 뒤로 며칠이 지났다.", "하지만 이야기는 여기서 끝나지 않았다."],
    ["내 마음을 꼭 닮은 말이 있다."],
    ["영화가 끝나고도 떠오른 건…"],
    ["우리 반에서 자주 들리는 말은…"],
    ["나는 이렇게 바뀌어야 한다고 생각한다.", "이 문제를 해결하려면…"],
    ["내가 이 영화를 추천하는 이유는…"],
    ["처음 만난 순간…"],
    ["미래의 나에게,"],
    ["오늘은 어떤 색일까?"],
  ];
  const items = [
    q.slice(1, 5),
    starters[c.kind],
    [
      q[3] + " 부분에 구체적인 예를 덧붙이면 어떨까요?",
      c.kind === 7
        ? "근거의 출처와 실제 사례를 덧붙여 보세요."
        : "그때의 소리나 친구가 한 말을 옮겨 보세요.",
      count < c.words
        ? "목표까지 " +
          (c.words - count) +
          "자예요. 가장 중요한 순간을 자세히 적어 보세요."
        : "분량을 채웠어요. 겹치는 설명을 줄여 보세요.",
    ],
    [
      "제목과 내용이 어울리나요?",
      q.at(-1)!,
      "반복한 표현이 없나요?",
      "소리 내어 읽을 때 자연스러운가요?",
    ],
  ];
  const n = Math.min(idx, (c.support ?? 4) - 1);
  return (
    <details className="coach">
      <summary>글쓰기 도움 · 막힌 부분 골라 보기</summary>
      <div className="row">
        {["글감 찾기", "첫 문장", "내용 늘리기", "스스로 점검"]
          .slice(0, c.support ?? 4)
          .map((s, i) => (
            <button
              key={i}
              type="button"
              className={n === i ? "dark" : ""}
              onClick={() => choose(i)}
            >
              {s}
            </button>
          ))}
      </div>
      <b>{v.prompt || q[0]}</b>
      {items[n].map((x) => (
        <label key={x} className="item">
          {n === 3 && (
            <input
              type="checkbox"
              checked={done.includes(x)}
              onChange={(e) =>
                finish(
                  e.target.checked ? [...done, x] : done.filter((t) => t !== x),
                )
              }
            />
          )}
          {x}
        </label>
      ))}
      {n === 0 && (
        <button type="button" onClick={plan}>
          생각 정리에 메모하기
        </button>
      )}
    </details>
  );
}
function Practice({ contest: c }: any) {
  const [point, rate] = state(0),
    [line, select] = state(0);
  return (
    <details className="coach">
      <summary>심사 연습 · 점수에 반영되지 않아요</summary>
      <article>
        비가 내리자 운동장이 조용해졌다. 우산 없이 서 있던 내 어깨 위로 노란
        지붕이 생겼다. 민지가 자기 우산을 내 쪽으로 기울였다.
      </article>
      {c.format !== "감상 중심" && (
        <>
          <b>표현력은 몇 점을 주고 싶나요?</b>
          <div className="row">
            {[2, 4, 6, 8, 10].map((n) => (
              <button
                key={n}
                className={n === point ? "dark" : ""}
                onClick={() => rate(n)}
              >
                {n}점
              </button>
            ))}
          </div>
          {!!point && (
            <p>
              내 기준 · {descriptor("표현", point / 10)}
              <br />
              예시 10점 · 우산을 노란 지붕으로 표현해 장면을 그려 볼 수 있어요.
            </p>
          )}
        </>
      )}
      <b>친구에게 도움이 되는 의견을 골라 보세요.</b>
      <div className="row">
        <button onClick={() => select(1)}>잘 썼다.</button>
        <button onClick={() => select(2)}>
          노란 지붕이라는 말에서 친구의 따뜻함이 느껴져.
        </button>
      </div>
      {!!line && (
        <p role="status">
          {line === 2
            ? "맞아요. 어떤 표현이 왜 좋은지 알려 줬어요."
            : "기억에 남은 표현과 그 이유를 하나 더 알려 주세요."}
        </p>
      )}
    </details>
  );
}

function Images({ items, change, busy, wait, sid }: any) {
  const { c, r, msg } = useApp(),
    [editing, edit] = state(-1);
  const upload = async (photo: string) =>
    (await request("upload", { photo, cid: c.id, code: r.code, sid })).picture;
  async function add(e: any, i?: number) {
    const files = Array.from(e.target.files || []) as File[];
    e.target.value = "";
    if (!files.length) return;
    if (i === undefined && items.length + files.length > 5)
      return msg("사진은 다섯 장까지 넣을 수 있어요.");
    wait(true);
    try {
      const batch = [...items];
      for (const f of files) {
        const key = await upload(await jpeg(f));
        if (i === undefined) batch.push(key);
        else batch[i] = key;
      }
      change(batch);
      edit(-1);
      msg("사진을 첨부했어요.");
    } catch (e: any) {
      msg(e.message || "사진을 확인하세요.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <Field label="손글씨 또는 그림 첨부 · 이름을 가려 주세요">
        <input
          type="file"
          disabled={busy}
          accept="image/*"
          multiple
          onChange={(e) => add(e)}
        />
      </Field>
      {sid && (
        <label>
          한 장씩 이어 찍기
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy || items.length >= 5}
            onChange={(e) => add(e)}
          />
        </label>
      )}
      {items.map((k, i) => (
        <div key={k} className="item stack">
          <b>
            사진 {i + 1} / {items.length}
          </b>
          <Photo picture={k} />
          <div className="row">
            {[-1, 1].map((d) => (
              <button
                type="button"
                key={d}
                disabled={busy || !items[i + d]}
                onClick={() => {
                  const a = items.slice();
                  [a[i], a[i + d]] = [a[i + d], a[i]];
                  edit(-1);
                  change(a);
                }}
              >
                {d < 0 ? "앞으로" : "뒤로"}
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={() => edit(i === editing ? -1 : i)}
            >
              자르기 · 밝기 · 이름 가리기
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                edit(-1);
                change(items.filter((_, j) => i !== j));
              }}
            >
              이 사진 삭제
            </button>
          </div>
          <details>
            <summary>한 장 교체</summary>
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => add(e, i)}
            />
          </details>
          {editing === i && (
            <Crop
              picture={k}
              busy={busy}
              save={async (data) => {
                wait(true);
                try {
                  const a = items.slice();
                  a[i] = await upload(data);
                  change(a);
                  edit(-1);
                } catch (e: any) {
                  msg(
                    /[가-힣]/.test(e.message)
                      ? e.message
                      : "연결을 확인한 뒤 다시 시도해 주세요.",
                  );
                } finally {
                  wait(false);
                }
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}
function Crop({ picture, busy, save }: any) {
  const { r, msg } = useApp();
  const [img, load] = state<HTMLImageElement>(),
    [settings, change] = state([0, 0, 0, 0, 100]),
    [masks, mark] = state<number[][]>([]);
  const ref = useRef<HTMLCanvasElement>(null),
    start = useRef<number[]>([]);
  effect(() => {
    let live = true;
    request("photo", { picture, code: r.code })
      .then((d) => {
        const image = new Image();
        image.onload = () => {
          if (live) load(image);
        };
        image.src = d.photo;
      })
      .catch(() => msg("사진을 다시 열어 주세요."));
    return () => {
      live = false;
    };
  }, [picture]);
  effect(() => {
    if (!img || !ref.current) return;
    const cv = ref.current,
      ctx = cv.getContext("2d")!,
      [l, r, t, b, light] = settings;
    cv.width = Math.max(1, Math.round((img.width * (100 - l - r)) / 100));
    cv.height = Math.max(1, Math.round((img.height * (100 - t - b)) / 100));
    ctx.drawImage(
      img,
      (img.width * l) / 100,
      (img.height * t) / 100,
      cv.width,
      cv.height,
      0,
      0,
      cv.width,
      cv.height,
    );
    if (light !== 100) {
      ctx.fillStyle = light > 100 ? "white" : "black";
      ctx.globalAlpha = Math.abs(light - 100) / 100;
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#182239";
    for (const [x, y, w, h] of masks) ctx.fillRect(x, y, w, h);
  }, [img, settings, masks]);
  function point(e) {
    const c = ref.current!,
      b = c.getBoundingClientRect();
    return [
      ((e.clientX - b.left) * c.width) / b.width,
      ((e.clientY - b.top) * c.height) / b.height,
    ];
  }
  return (
    <div className="hint stack">
      <p>
        가릴 이름 위를 손가락이나 마우스로 드래그하세요. 가린 뒤에는 자르기를
        잠급니다.
      </p>
      <canvas
        ref={ref}
        style={{ width: "100%", touchAction: "none" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = point(e);
        }}
        onPointerUp={(e) => {
          if (!start.current.length) return;
          const [x, y] = start.current,
            [a, b] = point(e);
          mark([...masks, [x, y, a - x, b - y]]);
          start.current = [];
        }}
      />
      {["왼쪽", "오른쪽", "위", "아래", "밝기"].map((l, i) => (
        <label key={l}>
          {l} {settings[i]}%
          <input
            type="range"
            min={i === 4 ? 65 : 0}
            max={i === 4 ? 135 : 45}
            disabled={i < 4 && !!masks.length}
            value={settings[i]}
            onChange={(e) =>
              change(settings.map((v, j) => (j === i ? +e.target.value : v)))
            }
          />
        </label>
      ))}
      <div className="row">
        <button type="button" onClick={() => mark(masks.slice(0, -1))}>
          가리기 취소
        </button>
        <button
          type="button"
          disabled={!img || busy}
          onClick={() => save(ref.current!.toDataURL("image/jpeg", 0.79))}
        >
          편집 적용
        </button>
      </div>
    </div>
  );
}
function PaperDesk() {
  const { c, r, send, msg } = useApp();
  const [sid, choose] = state(""),
    [items, change] = state<string[]>([]),
    [busy, wait] = state(false),
    [title, name] = state("");
  async function sheets(grid: boolean) {
    const papers = c.works.filter(
      (w) => w.paper || (w.submitted && (!w.body || !!w.picture)),
    );
    const labels = papers.length
      ? papers.map(numberOf)
      : ["작품 번호 __________________"];
    const qr = await Promise.all(
      labels.map((_, i) =>
        QRCode.toDataURL(
          location.origin +
            "/?join=" +
            r.code +
            (papers[i] ? "&paper=" + papers[i].id : ""),
          { width: 320, margin: 3 },
        ),
      ),
    );
    printPages(
      c.name,
      labels.map((l) => [
        c.name + " · " + l,
        "제목 ________________________________",
        "이름을 쓰지 마세요. QR로 학급에 입장해요.",
        ...Array(20).fill(""),
      ]),
      grid ? "manuscriptSheet" : "ruledSheet",
      "A4",
      "밤하늘",
      qr,
    );
  }
  return (
    <details className="panel">
      <summary>
        종이 수업 · 배부 {c.works.filter((w) => w.handoff === "배부").length}편
        · 회수 {c.works.filter((w) => w.handoff === "회수").length}편
      </summary>
      <div className="stack">
        <small>
          종이 작품 일괄 등록 후 해당 작품 번호와 학급 입장 QR이 인쇄됩니다.
          실제로 받은 종이만 아래 작품 목록에서 회수로 바꾸세요. 승인 전까지
          사진을 붙일 수 있어요.
        </small>
        <div className="row">
          <button onClick={() => sheets(true)}>400자 원고지</button>
          <button onClick={() => sheets(false)}>줄글 활동지</button>
        </div>
        <b>
          미회수 ·{" "}
          {c.works
            .filter((w) => w.handoff && w.handoff !== "회수")
            .map((w) => r.roster.find((s) => s.id === w.author)?.name)
            .join(", ") || "없음"}
        </b>
        <b>학생 대신 촬영본 등록</b>
        <select
          disabled={busy}
          aria-label="대신 등록할 학생"
          value={sid}
          onChange={(e) => {
            change([]);
            choose(e.target.value);
            name("");
          }}
        >
          <option value="">학생 선택</option>
          {r.roster
            .filter(
              (s) =>
                !s.absent &&
                !c.works.find(
                  (w) =>
                    w.author === s.id && (w.approved || w.paperPhotos?.length),
                ),
            )
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
        {sid && (
          <>
            <input
              placeholder="종이 작품 제목"
              value={title}
              onChange={(e) => name(e.target.value)}
            />
            <Images
              items={items}
              change={change}
              wait={wait}
              busy={busy}
              sid={sid}
            />
            <button
              disabled={!items.length || busy}
              onClick={async () => {
                if (await send("scan", { images: items, sid, title })) {
                  change([]);
                  choose("");
                  msg("교사 검토 대기에 등록했습니다.");
                }
              }}
            >
              촬영본 등록
            </button>
          </>
        )}
        <label>
          활동지 QR 촬영 · 작품 자동 선택
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              wait(true);
              try {
                const read = (await import("jsqr")).default;
                const img = await createImageBitmap(f);
                const el = document.createElement("canvas"),
                  k = Math.min(1, 2000 / Math.max(img.width, img.height));
                el.width = img.width * k;
                el.height = img.height * k;
                const ctx = el.getContext("2d")!;
                ctx.drawImage(img, 0, 0, el.width, el.height);
                img.close();
                const url = new URL(
                  read(
                    ctx.getImageData(0, 0, el.width, el.height).data,
                    el.width,
                    el.height,
                  )?.data || "",
                );
                const w = c.works.find(
                  (w) =>
                    w.id === url.searchParams.get("paper") &&
                    !w.approved &&
                    !w.paperPhotos?.length,
                );
                if (
                  url.origin !== location.origin ||
                  url.searchParams.get("join") !== r.code ||
                  !w
                )
                  throw Error();
                if (
                  items.length &&
                  !(await askFirst("선택한 촬영본을 비우고 작품을 변경할까요?"))
                )
                  return;
                choose(w.author);
                change([]);
                name(w.title);
                msg(numberOf(w) + " 연결 완료");
              } catch {
                msg(
                  "이 대회의 미승인 작품 QR을 가까이 찍거나 학생을 직접 골라 주세요.",
                );
              } finally {
                wait(false);
              }
            }}
          />
        </label>
        {sid && (
          <b>
            {c.works.filter((w) => w.author === sid).map(numberOf)} · 사진은
            5장까지 차례로 추가하거나 함께 선택할 수 있습니다.
          </b>
        )}
      </div>
    </details>
  );
}

function Entrance({ close }) {
  const { r, msg } = useApp(),
    box = useRef<HTMLDialogElement>(null);
  const link = location.origin + "/?join=" + r.code;
  effect(() => {
    box.current?.showModal();
  }, []);
  return (
    <dialog ref={box} className="panel" onCancel={close}>
      <div className="stack">
        <h2>{r.name} · 학생 입장</h2>
        <Qr code={r.code} />
        <b>참가 코드 {r.code}</b>
        <small>개인 입장번호는 카드로 따로 전달하세요.</small>
        <input
          readOnly
          value={link}
          aria-label="학급 링크"
          onFocus={(e) => e.target.select()}
        />
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              close();
              msg("학급 링크를 복사했어요.");
            } catch {
              box.current?.querySelector("input")?.select();
            }
          }}
        >
          학급 링크 복사
        </button>
        <button
          onClick={async () => {
            const a = document.createElement("a");
            a.href = await QRCode.toDataURL(link, { width: 900 });
            a.download = r.name + " 입장 QR.png";
            a.click();
          }}
        >
          QR 그림 저장
        </button>
        <button data-qr="" onClick={close}>
          앱 첫 화면 QR
        </button>
        <button onClick={close}>닫기</button>
      </div>
    </dialog>
  );
}
function Teaching({ next, close }) {
  const { r, c, send } = useApp(),
    [sid, select] = state(""),
    [mask, toggle] = state(true),
    [inbox, open] = state(false);
  effect(() => {
    sessionStorage.setItem("screenSafe", "yes");
  }, []);
  const helped = r.roster
    .filter((s) => c.signals?.[s.id]?.help)
    .sort(
      (x, y) => (c.signals![x.id].helpAt || 0) - (c.signals![y.id].helpAt || 0),
    );
  const seat = r.roster.findIndex((s) => s.id === sid);
  const selected = c.works.find((w) => w.author === sid);
  const stamp = selected?.activity;
  const active = r.roster.filter((s) => !s.absent);
  const line = c.signals?.[sid],
    pending = c.works.filter((w) => w.submitted && !w.approved);
  return (
    <section className="teaching stack">
      <div className="srOnly" aria-live="polite">
        {helped.length}명 도움 요청
      </div>
      <div className="row controls">
        <strong>{stages[c.stage]}</strong>
        <ClassControls c={c} send={send} />
        {c.stage === 1 && (
          <>
            <Timer c={c} />
            <button
              disabled={c.suspended}
              onClick={() => send("clock", { more: true })}
            >
              +5분
            </button>
          </>
        )}
        <button onClick={() => send("suspend")}>
          {c.suspended ? "수업 재개" : "잠시 멈춤"}
        </button>
        <button
          onClick={async () => {
            const text = await askText("수업 공지", c.bulletin);
            if (text !== null) send("notice", { text });
          }}
        >
          공지
        </button>
        <button
          onClick={async () => {
            if (
              mask &&
              !(await askFirst(
                "학생 이름을 표시합니다. 화면 공유를 중지했나요?",
              ))
            )
              return;
            toggle(!mask);
            select("");
          }}
        >
          {mask ? "이름 표시" : "이름 가리기"}
        </button>
        {c.stage < 6 && (
          <button
            className="primary"
            disabled={c.suspended}
            onClick={pending.length ? () => open(!inbox) : next}
          >
            {pending.length
              ? "제출작 확인"
              : c.format === "예선·결선" && c.stage === 2 && !c.finalists
                ? "결선 확인"
                : "다음 단계"}
          </button>
        )}
        <button
          onClick={async () => {
            const text = await askText("전체 화면에 보낼 긴급 공지");
            if (text) send("notice", { text: "🚨 " + text });
          }}
        >
          긴급 공지
        </button>
        {helped.length > 0 && (
          <button className="gold" onClick={() => select(helped[0].id)}>
            먼저 손든 학생
          </button>
        )}
        <button onClick={close}>상세 관리</button>
      </div>

      <b>
        {c.name} · 제출{" "}
        {
          active.filter((s) =>
            c.works.some((w) => w.author === s.id && w.submitted),
          ).length
        }
        /{active.length} · 손들기{" "}
        {active.filter((s) => c.signals?.[s.id]?.help).length}명
      </b>
      <progress
        className="pace5"
        aria-label="참여 현황"
        value={
          c.stage === 2
            ? c.reviews.filter((v) => v.by !== "teacher" && !v.invalid).length
            : active.filter((s) =>
                c.works.some((w) => w.author === s.id && w.submitted),
              ).length
        }
        max={Math.max(
          1,
          c.stage === 2 ? Object.values(c.tasks).flat().length : active.length,
        )}
      />
      <Deadline c={c} />
      {c.bulletin && <span>{c.bulletin}</span>}
      {inbox && !!pending.length && (
        <div className="panel stack">
          <button onClick={() => open(false)}>목록 닫기</button>
          {pending.map((w) => (
            <details key={w.id}>
              <summary>
                {numberOf(w)} ·{" "}
                {r.roster.findIndex((x) => x.id === w.author) + 1}번 · 원고 보기
              </summary>
              <p>{w.title}</p>
              <p className="pre">{w.body}</p>
              <Gallery w={w} />
              <button onClick={() => send("approve", { work: w.id })}>
                승인
              </button>
              <button
                onClick={() => send("approve", { work: w.id, refuse: true })}
              >
                반환
              </button>
            </details>
          ))}
        </div>
      )}
      <div className="desks">
        {r.roster.map((s, i) => {
          const w = c.works.find((w) => w.author === s.id),
            tasks = c.tasks[s.id] || [],
            done = c.reviews.filter((v) => v.by === s.id && !v.invalid).length,
            help = c.signals?.[s.id]?.help;
          return (
            <button
              key={s.id}
              aria-pressed={sid === s.id}
              className={
                help
                  ? "helping"
                  : s.absent
                    ? "away5"
                    : (
                          c.stage === 2
                            ? tasks.length && done >= tasks.length
                            : w?.submitted
                        )
                      ? "sent"
                      : w
                        ? "working5"
                        : ""
              }
              onClick={() => select(s.id)}
            >
              <b>{mask ? i + 1 + "번" : s.name}</b>
              <small>
                {s.absent
                  ? "결석"
                  : help
                    ? "✋ 도움 요청"
                    : s.leftAt
                      ? "접속 종료"
                      : s.seen && Date.now() - s.seen > 180000
                        ? "통신 확인"
                        : s.saving
                          ? "저장 중"
                          : c.stage === 2 && tasks.length
                            ? done + "/" + tasks.length + " 심사"
                            : w?.submitted
                              ? "✓ 제출"
                              : w
                                ? "작성 중"
                                : s.seen
                                  ? "입장"
                                  : "대기"}
              </small>
            </button>
          );
        })}
      </div>
      {sid && (
        <div className="row">
          <b>
            {seat + 1}번 · 마지막 저장{" "}
            {stamp ? new Date(stamp).toLocaleTimeString("ko") : "기록 없음"}
          </b>
          {!mask && line?.help}
          <button
            onClick={async () => {
              const text = await askText("개별 안내");
              if (text) send("direct", { sid, text });
            }}
          >
            개별 안내
          </button>
          {line?.help && (
            <button onClick={() => send("resolve", { sid })}>도움 완료</button>
          )}
          <button onClick={() => select("")}>닫기</button>
        </div>
      )}
    </section>
  );
}
function FreeTime({ t }: { t: Contest }) {
  const { id } = useApp(),
    [word, put] = state("");
  if (
    t.suspended ||
    t.stage !== 1 ||
    !t.works.some((w) => w.author === id && w.submitted)
  )
    return null;
  return (
    <details>
      <summary>표현 연습 · 자유 활동</summary>
      <p>
        ‘비가 왔다’를 소리나 냄새를 담아 한 문장으로 바꿔 보세요. 연습은
        저장되지 않아요.
      </p>
      <input
        value={word}
        onChange={(e) => put(e.target.value)}
        placeholder="예) 창틀을 두드리는 소리에 잠이 깼다."
      />
    </details>
  );
}

function Corrections({ w, teacher = false }: { w: Work; teacher?: boolean }) {
  const [only, filter] = state(false);
  const notes = w.corrections || [],
    remaining = notes.filter((x) => (teacher ? !x.checked : !x.after));
  const { r, c, send } = useApp(),
    [kind, choose] = state("표현"),
    [note, edit] = state(""),
    [span, select] = state({ start: 0, quote: "" });
  const past = r.contests.flatMap(
    (t) => t.works.find((x) => x.author === w.author)?.corrections || [],
  );
  const categories = ["맞춤법", "표현", "구성", "내용"];
  return (
    <details className="stack editNotes">
      <summary>문장 첨삭 · {w.corrections?.length || 0}건</summary>
      {!!notes.length && (
        <div className="row">
          <progress
            max={notes.length}
            value={notes.length - remaining.length}
            aria-label="첨삭 진행"
          />
          <b>
            {teacher ? "확인" : "반영"} {notes.length - remaining.length}/
            {notes.length}건
          </b>
          <button
            type="button"
            aria-pressed={only}
            onClick={() => filter(!only)}
          >
            {only ? "전체 보기" : "남은 첨삭만 보기"}
          </button>
        </div>
      )}
      <Marked w={w} />
      {teacher && w.revision && <ChangeText a={w.body} b={w.revision} />}
      <small>
        불러온 글의 첨삭 기록 ·{" "}
        {categories
          .map((k) => k + " " + past.filter((v) => v.kind === k).length)
          .join(" · ")}
      </small>
      {teacher && (
        <div className="stack">
          <label>
            원문에서 고칠 부분을 선택하세요
            <textarea
              readOnly
              rows={5}
              value={w.body}
              onSelect={(e) => {
                const el = e.currentTarget,
                  part = w.body.slice(el.selectionStart, el.selectionEnd);
                select({
                  start:
                    el.selectionStart + part.length - part.trimStart().length,
                  quote: part.trim(),
                });
              }}
            />
          </label>
          <b>선택한 부분 · {span.quote || "아직 없음"}</b>
          <Select value={kind} set={choose} items={categories} />
          <input
            placeholder="어떻게 고치면 좋을까요?"
            maxLength={400}
            value={note}
            onChange={(e) => edit(e.target.value)}
          />
          <button
            disabled={!span.quote || !note.trim()}
            onClick={async () => {
              if (await send("annotate", { work: w.id, kind, ...span, note }))
                edit("");
            }}
          >
            첨삭 추가
          </button>
        </div>
      )}
      {(only ? remaining : notes).map((v) => (
        <div className="item stack" key={v.key}>
          <b>
            {v.kind} ·{" "}
            {v.checked
              ? "선생님 확인 완료"
              : v.after
                ? "반영 확인 대기"
                : "고쳐 볼 부분"}
          </b>
          <article>{v.quote}</article>
          {!teacher && c.stage === 6 && (
            <button
              onClick={() => {
                const el =
                  document.querySelector<HTMLTextAreaElement>("#revision4");
                if (!el) return;
                const src = v.after || v.quote,
                  at = el.value.indexOf(src, Math.max(0, v.start - 12)),
                  pos = at < 0 ? Math.min(el.value.length, v.start) : at;
                el.focus();
                el.setSelectionRange(pos, pos + src.length);
                el.scrollIntoView({ block: "center" });
                el.scrollTop = Math.max(
                  0,
                  (el.scrollHeight * pos) / Math.max(1, el.value.length) -
                    el.clientHeight / 2,
                );
              }}
            >
              해당 문장으로 이동
            </button>
          )}
          <p>{v.note}</p>
          {v.after && <p>→ {v.after}</p>}
          {teacher ? (
            <div className="row">
              {v.after && (
                <button
                  onClick={() =>
                    send("verifyFix", {
                      work: w.id,
                      key: v.key,
                      after: v.after,
                    })
                  }
                >
                  {v.checked ? "다시 검토" : "반영 확인"}
                </button>
              )}
              <button
                onClick={async () => {
                  if (await askFirst("이 첨삭을 지울까요?"))
                    send("removeFix", { work: w.id, key: v.key });
                }}
              >
                첨삭 삭제
              </button>
            </div>
          ) : (
            c.stage === 6 && (
              <button
                onClick={async () => {
                  const el =
                    document.querySelector<HTMLTextAreaElement>("#revision4");
                  const after =
                    el?.value
                      .slice(el.selectionStart, el.selectionEnd)
                      .trim() ||
                    (await askText(
                      "고쳐 쓴 글을 저장한 다음 수정한 문장을 선택하거나 여기에 붙여 주세요.",
                      v.after || "",
                    ));
                  if (after) send("fix", { key: v.key, work: w.id, after });
                }}
              >
                선택 문장 반영 · 교사 재확인 요청
              </button>
            )
          )}
        </div>
      ))}
    </details>
  );
}
function ExhibitControls({ w }) {
  const { r, send } = useApp(),
    item = r.exhibits?.[w.id],
    [art, addArt] = state<string[]>([]),
    [saving, setSaving] = state(false),
    [label, choose] = state("우리 반 작품"),
    [term, period] = state(
      r.contests.find((c) => c.id === w.cid)?.term ||
        new Date().getFullYear() + "년 1학기",
    );
  const args = { cid: w.cid, work: w.id, proof: w.proof };
  if (!w.body && !w.revision) return null;
  return (
    <div className="hint stack">
      <b>문학관 · 학급 전시와 외부 링크 별도 관리</b>
      {item && item.stamp !== w.proof && (
        <div className="stack">
          <b>
            전시 중인 글과 다른 원고입니다. 현재 전시본은 교체 전까지
            유지됩니다.
          </b>
          <article>{item.edition?.body}</article>
          <button
            onClick={async () => {
              if (
                await askFirst(
                  "현재 원고를 검수하고 전시본을 교체할까요? 기존 외부 링크와 응원은 종료됩니다.",
                )
              )
                send("proof", { ...args, replace: true });
            }}
          >
            수정본 검수 후 전시 교체
          </button>
          {item.token && (
            <button onClick={() => send("share", { ...args, enable: false })}>
              기존 외부 공유 중단
            </button>
          )}
          <button onClick={() => send("unlist", args)}>전시 내리기</button>
        </div>
      )}
      {item?.previous?.map((ed) => (
        <details key={ed.stamp}>
          <summary>
            이전 전시본 · {new Date(ed.at).toLocaleString("ko")}
          </summary>
          <article>{ed.body}</article>
          <button
            onClick={async () => {
              if (
                await askFirst("이 전시본으로 복원하고 외부 링크를 종료할까요?")
              )
                send("restoreEdition", { ...args, stamp: ed.stamp });
            }}
          >
            이전 전시본 복원
          </button>
        </details>
      ))}
      {item && item.stamp !== w.proof ? null : item?.stamp === w.proof ? (
        <>
          <button onClick={() => send("unlist", args)}>전시 내리기</button>
          {item?.token && item.until! > Date.now() ? (
            <>
              <small>
                {new Date(item.until!).toLocaleDateString("ko")}까지 링크를 아는
                사람이 읽을 수 있습니다.
              </small>
              <input
                readOnly
                aria-label="외부 전시 링크"
                onFocus={(e) => e.target.select()}
                value={location.origin + "/#read=" + r.code + "." + item.token}
              />
              <button onClick={() => send("share", { ...args, enable: false })}>
                외부 공유 중단
              </button>
            </>
          ) : (
            <button
              onClick={async () => {
                if (
                  await askFirst(
                    "외부 공개에 대해 학생과 보호자의 별도 동의를 확인했으며 필명·제목·본문에 개인정보가 없나요? 링크를 아는 사람은 7일간 읽을 수 있어요.",
                  )
                )
                  send("share", { ...args, enable: true, consent: true });
              }}
            >
              외부 공유 동의 확인 후 7일 링크 발급
            </button>
          )}
        </>
      ) : (
        <>
          <Select
            value={label}
            set={choose}
            items={["우리 반 작품", "이달의 작가", "명예의 전당"]}
          />
          <input
            aria-label="전시 학기"
            value={term}
            onChange={(e) => period(e.target.value)}
            maxLength={30}
          />
          <label>
            작품 표지·삽화 추가 (학급 전시 및 작품집 전용)
            <input
              type="file"
              accept="image/*"
              disabled={saving || art.length >= 5}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = "";
                setSaving(true);
                try {
                  const d = await send("upload", {
                    cid: w.cid,
                    sid: w.author,
                    art: true,
                    photo: await jpeg(f),
                  });
                  if (d?.picture) addArt((a) => a.concat(d.picture));
                } catch {
                  await inform("그림 파일을 확인하세요.");
                } finally {
                  setSaving(false);
                }
              }}
            />
          </label>
          {art.map((p) => (
            <div key={p}>
              <Photo picture={p} />
              <button onClick={() => addArt(art.filter((x) => x !== p))}>
                삽화 제외
              </button>
            </div>
          ))}
          <button
            disabled={saving}
            onClick={async () => {
              if (
                await askFirst(
                  "필명과 글, 선택한 삽화의 학급 전시 동의를 확인했나요?",
                )
              )
                send("exhibit", { ...args, label, term, art, sid: w.author });
            }}
          >
            학급 안에서 전시
          </button>
        </>
      )}
    </div>
  );
}
function Museum() {
  const { r, id, send, go } = useApp(),
    [items, put] = state<any[]>([]),
    [author, byAuthor] = state(""),
    [term, choose] = state("모든 학기"),
    [kind, category] = state("모든 갈래"),
    [label, select] = state("모든 전시"),
    [reading, read] = state(""),
    [termText, search] = state("");
  const [fontSize, setSize] = useSetting("readSize", 21),
    [lineHeight, space] = useSetting("readSpacing", 2),
    [paper, shade] = useSetting("readPaper", 0);
  const key = "bookmark5." + r.code + "." + id,
    [resume, remember] = state(""),
    shelf = useRef(0);
  effect(() => {
    try {
      remember(sessionStorage.getItem(key) || "");
    } catch {}
  }, [key]);
  const refresh = () => send("museum").then((d) => put(d?.items || []));
  effect(() => {
    void refresh();
  }, []);
  const list = items.filter(
    (w) =>
      (!termText.trim() ||
        [w.title, w.pen].join(" ").includes(termText.trim())) &&
      (!author || w.authorKey === author) &&
      (term === "모든 학기" || w.term === term) &&
      (kind === "모든 갈래" || titles[w.kind] === kind) &&
      (label === "모든 전시" || w.label === label),
  );
  const page = list.findIndex((w) => w.work === reading),
    last = list.findIndex((w) => w.work === resume);
  function turn(i: number) {
    const x = list[i];
    if (page < 0) shelf.current = window.scrollY;
    read(x?.work || "");
    if (x) {
      remember(x.work);
      try {
        sessionStorage.setItem(key, x.work);
      } catch {}
    }
    requestAnimationFrame(() => window.scrollTo(0, x ? 0 : shelf.current));
  }
  effect(() => {
    if (page < 0) return;
    const pos = key + "." + reading;
    try {
      const y = Number(sessionStorage.getItem(pos));
      if (y) requestAnimationFrame(() => window.scrollTo(0, y));
    } catch {}
    const save = () => {
      try {
        sessionStorage.setItem(pos, String(Math.round(window.scrollY)));
      } catch {}
    };
    window.addEventListener("scroll", save);
    return () => window.removeEventListener("scroll", save);
  }, [reading, page, key]);
  const options = (key) => [...new Set(items.map(key))];
  return (
    <div className="stack library5">
      <div className="between">
        <h2>우리 반 문학관</h2>
        {author && (
          <button
            onClick={() => {
              byAuthor("");
              turn(-1);
            }}
          >
            작가 페이지 닫기 · 전체 전시
          </button>
        )}
        <div className="row">
          <button onClick={refresh}>전시 새로고침</button>
          {id === "teacher" && (
            <button onClick={() => go("book")}>작품집에서 전시 관리</button>
          )}
        </div>
      </div>
      <div className="row libraryFilters5" hidden={page >= 0}>
        <input
          type="search"
          placeholder="제목이나 필명 찾기"
          aria-label="제목이나 필명 찾기"
          value={termText}
          onChange={(e) => search(e.target.value)}
        />
        {[
          [term, choose, ["모든 학기", ...options((w) => w.term)]],
          [kind, category, ["모든 갈래", ...options((w) => titles[w.kind])]],
          [label, select, ["모든 전시", ...options((w) => w.label)]],
        ].map(([value, set, items]: any, i) => (
          <Select
            key={i}
            value={value}
            set={(v) => {
              set(v);
              turn(-1);
            }}
            items={items}
          />
        ))}
      </div>
      {!list.length ? (
        <p>
          {items.length
            ? "조건에 맞는 전시 글이 없어요."
            : "아직 전시된 글이 없어요."}
        </p>
      ) : (
        <div className="row readerNav5">
          {page < 0 ? (
            <>
              <b>{list.length}편</b>
              {last >= 0 && (
                <button onClick={() => turn(last)}>
                  이어서 읽기 · {list[last].title}
                </button>
              )}
            </>
          ) : null}
          <button onClick={() => turn(page < 0 ? 0 : -1)}>
            {page < 0 ? "전자책으로 읽기" : "목록 보기"}
          </button>
          {page >= 0 && (
            <>
              <button disabled={!page} onClick={() => turn(page - 1)}>
                이전 글
              </button>
              {page + 1}/{list.length}
              <button
                disabled={page >= list.length - 1}
                onClick={() => turn(page + 1)}
              >
                다음 글
              </button>
            </>
          )}
        </div>
      )}

      {page < 0 && (
        <div className="shelf5">
          {list.map((w, i) => (
            <button
              key={w.work}
              className={"cover5 coverColor5-" + (i % 5)}
              onClick={() => turn(i)}
            >
              <small>
                <CoverArt {...{ w, r }} />
                {w.label === "이달의 작가" ? "★ " : ""}
                {w.label}
              </small>
              <strong>{w.title}</strong>
              <span>{w.pen} 씀</span>
              <i aria-hidden="true">✦</i>
              <small>
                {titles[w.kind]} · 응원 {w.cheers}
              </small>
            </button>
          ))}
        </div>
      )}
      {page >= 0 && (
        <details className="type5">
          <summary>가　독서 설정</summary>
          <div className="row">
            <label>
              글자 {fontSize}px
              <input
                type="range"
                min="16"
                max="32"
                value={fontSize}
                onChange={(e) => setSize(+e.target.value)}
              />
            </label>
            <label>
              줄 간격 {lineHeight}
              <input
                type="range"
                min="1.5"
                max="2.6"
                step="0.1"
                value={lineHeight}
                onChange={(e) => space(+e.target.value)}
              />
            </label>
            {["흰 종이", "미색 종이", "밤 독서"].map((x, i) => (
              <button
                key={x}
                aria-pressed={paper === i}
                onClick={() => shade(i)}
              >
                {x}
              </button>
            ))}
          </div>
        </details>
      )}
      {list.map((w, i) => {
        const act = async (a, b = {}) => {
          if (
            await send(a, { cid: w.cid, work: w.work, stamp: w.stamp, ...b })
          ) {
            if (a === "unlist") turn(-1);
            await refresh();
          }
        };
        return page !== i ? null : (
          <section
            key={w.work}
            className={"panel stack reader5 paperTone5-" + paper}
          >
            <h2>{w.title}</h2>
            <p>
              {w.label} · {w.pen} · 응원 {w.cheers}
            </p>

            <small>
              {w.term} · {titles[w.kind]}
            </small>
            <button
              onClick={() => {
                byAuthor(w.authorKey);
                turn(-1);
                choose("모든 학기");
                search("");
                category("모든 갈래");
                select("모든 전시");
              }}
            >
              {w.pen} 작가 페이지
            </button>
            {r.roster[0]?.editor && id !== "teacher" && !w.mine && (
              <button onClick={() => act("nominate")}>
                {w.nominated ? "편집위원 추천 취소" : "문집 수록 추천"}
              </button>
            )}
            {w.art?.map((p) => (
              <Photo key={p} picture={p} />
            ))}
            <article style={{ fontSize, lineHeight }}>{w.body}</article>
            <Wall {...{ w, id, act }} />
            {id === "teacher" ? (
              <button
                onClick={async () => {
                  if (await askFirst("이 작품을 문학관에서 내릴까요?"))
                    await act("unlist");
                }}
              >
                전시 내리기
              </button>
            ) : (
              !w.mine && (
                <div className="row">
                  <button onClick={() => act("cheer")}>
                    {w.liked ? "응원 취소" : "응원하기"}
                  </button>
                  <button
                    onClick={async () => {
                      const text = await askText(
                        "기억에 남는 문장을 원문에서 골라 주세요. 비우면 선택을 취소해요.",
                        window.getSelection()?.toString() || w.line || "",
                      );
                      if (text !== null) act("line", { text });
                    }}
                  >
                    기억에 남는 문장
                  </button>
                </div>
              )
            )}
            {w.lines.map((q, i) => (
              <p key={i}>“{q}”</p>
            ))}
            <div className="between">
              <button onClick={() => turn(-1)}>책장으로</button>
              {page < list.length - 1 && (
                <button onClick={() => turn(page + 1)}>다음 작품 읽기</button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function CoursePicker({ use }) {
  const { r, msg, send, go } = useApp(),
    [band, change] = state(
      Math.max(0, Math.min(2, Math.floor(((parseInt(r.grade) || 5) - 1) / 2))),
    );
  return (
    <details className="hint stack coursePicker">
      <summary>학년군별 글쓰기 수업 · 8차시</summary>
      <SeriesForm
        key={band}
        band={band}
        submit={async (opts) => {
          if (await send("series", opts)) go("class");
        }}
      />
      <Select
        value={tracks[band]}
        items={tracks}
        set={(x) => change(tracks.indexOf(x))}
      />
      <small>
        엽쌤스쿨 수업 예시입니다. 차시를 고르면 글감·분량·심사 방법이
        적용됩니다.{" "}
        <a
          href="https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=141&boardSeq=93458&lev=0&m=040401&opType=N&page=1&s=moe&searchType=null&statusYN=W"
          target="_blank"
          rel="noreferrer"
        >
          교육부 교육과정 고시
        </a>
      </small>
      <button
        onClick={() =>
          printPages(
            tracks[band],
            courses[band].map(([, title, prompt, goal], i) => {
              const o = program(band, i);
              return [
                o.name,
                tracks[band],
                prompt,
                goal,
                "도입 · 짝에게 떠오른 생각을 말해요.",
                "글쓰기 " + o.minutes + "분 · 약 " + o.words + "자",
                "나눔 · 친구 " +
                  o.count +
                  "명에게 기억에 남은 표현을 알려 줘요.",
                "마무리 · 받은 의견으로 한 문장을 고쳐요.",
                i === 7
                  ? "수록 동의와 원고 검수를 마치고 작품집에서 인쇄해요."
                  : "다음 차시 · " + courses[band][i + 1][1],
              ];
            }),
          )
        }
      >
        수업안 8차시 인쇄
      </button>
      {courses[band].map(([, title, prompt, goal], i) => (
        <div key={i}>
          <button
            onClick={() => {
              use(program(band, i));
              msg(i + 1 + "차시를 적용했어요. 아래에서 조정하고 개최하세요.");
            }}
          >
            {i + 1}차시 · {title} 적용
          </button>
          <p>
            {prompt} · {goal}
          </p>
        </div>
      ))}
    </details>
  );
}

function StoragePanel() {
  const { r, send } = useApp(),
    [data, set] = state<any>(),
    [copy, include] = state(false);
  const unit = (n: number) =>
    (n / 1024).toLocaleString("ko", { maximumFractionDigits: 1 }) + " KB";
  return (
    <div className="stack">
      <button onClick={async () => set((await send("stats"))?.stats)}>
        사용량과 서버 응답 확인
      </button>
      {data && (
        <div className="stack">
          <b>
            학급 기록 {unit(data.size)} · 사진 원본 {unit(data.media)}{" "}
            {data.unknown > 0 && " (이전 사진 " + data.unknown + "장 제외)"}
          </b>
          <small>
            학급과 복원 지점의 JSON 크기입니다. 별도 백업과 저장소 관리 공간은
            제외됩니다.
          </small>
          {data.contests.map((v, i) => (
            <span key={i}>
              {v.name} · {unit(v.bytes)}
            </span>
          ))}
          <b>
            현재 서버의 최근 {data.calls}건 · 쓰기 {data.writes} · 오류{" "}
            {data.errors} · 응답 95백분위 {data.p95}ms
          </b>
          <small>
            서버 인스턴스별 최대 100건입니다. 서버가 다시 시작되면 초기화됩니다.
          </small>
          <span>
            제출 시점 {data.receipts}편 · 수업 중 백업{" "}
            {data.period ? new Date(data.period).toLocaleString("ko") : "대기"}{" "}
            · 복원 직전{" "}
            {data.rescue ? new Date(data.rescue).toLocaleString("ko") : "없음"}
          </span>
          <details>
            <summary>일별 응답 통계 · 최근 90일</summary>
            <small>
              기록된 요청을 동기화·현황 조회 시 묶어서 저장합니다. 서버 재시작
              시 미집계 요청이 빠질 수 있습니다.
            </small>
            {Object.entries(data.history || {})
              .reverse()
              .map(([day, v]: any) => (
                <p key={day}>
                  {day} · {v.count}회 · 쓰기 {v.writes} · 오류 {v.errors} · 평균{" "}
                  {Math.round(v.ms / v.count)}ms · 최대 {v.peak}ms
                </p>
              ))}
          </details>
        </div>
      )}
      <small>
        단계 전환·보관·일괄 승인 등 주요 작업 직전에 학급을 자동 백업합니다.
        하루에 한 번 갱신하며 수동 백업은 따로 보존합니다. 활동 중에는 동기화 시
        약 5분 간격으로 별도 저장합니다. 원고별 마지막 제출본도 유지합니다.
      </small>
      <Recover refresh={() => set(undefined)} />
      <label>
        <input
          type="checkbox"
          checked={copy}
          onChange={(e) => include(e.target.checked)}
        />{" "}
        새 학급에 현재 이름도 복사
      </label>
      <button
        onClick={async () => {
          const name = await askText(
            "새 학급 이름 · 학생 수와 양식만 이어지고, 입장번호는 새로 발급합니다.",
          );
          if (!name) return;
          const grade = await askText("새 학년", r.grade);
          if (grade) send("transfer", { name, grade, names: copy });
        }}
      >
        새 학년 학급 만들기
      </button>
    </div>
  );
}

function SeriesForm({ band, submit }) {
  const [term, rename] = state("우리 반 글쓰기"),
    [busy, wait] = state(false);
  const [goals, set] = state(courses[band].map((x) => x[3])),
    [dates, plan] = state<string[]>(Array(8).fill(""));
  return (
    <details className="panel">
      <summary>8차시 일괄 개설 · 일정과 목표</summary>
      <div className="stack">
        <label>
          과정명·학기
          <input
            maxLength={30}
            value={term}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <small>
          비운 차시는 교사가 직접 시작합니다. 예약은 이 기기의 현지 시각
          기준입니다.
        </small>
        {goals.map((goal, i) => (
          <div className="stack item" key={i}>
            <b>{program(band, i).name}</b>
            <input
              aria-label={i + 1 + "차시 목표"}
              maxLength={500}
              value={goal}
              onChange={(e) =>
                set(goals.map((x, k) => (k === i ? e.target.value : x)))
              }
            />
            <input
              aria-label={i + 1 + "차시 일정"}
              type="datetime-local"
              value={dates[i]}
              onChange={(e) =>
                plan(dates.map((x, k) => (k === i ? e.target.value : x)))
              }
            />
          </div>
        ))}
        <button
          disabled={busy}
          onClick={async () => {
            if (!(await askFirst("8개 수업을 한 번에 만들까요?"))) return;
            wait(true);
            try {
              await submit({
                term,
                band,
                dates: dates.map((x) => (x ? new Date(x).toISOString() : "")),
                goals,
              });
            } finally {
              wait(false);
            }
          }}
        >
          8차시 모두 만들기
        </button>
      </div>
    </details>
  );
}
function SourceList({ apply }) {
  const { c, r } = useApp(),
    [list, set] = state<any[]>([]),
    [error, retry] = state(false);
  function load() {
    request("sources", { cid: c.id, code: r.code })
      .then((d) => {
        set(d.sources);
        retry(false);
      })
      .catch(() => retry(true));
  }
  effect(load, [c.id]);
  return error ? (
    <button type="button" onClick={load}>
      이전 차시 다시 연결
    </button>
  ) : (
    <details>
      <summary>이전 차시의 내 작품 {list.length}편</summary>
      {list.map((x, i) => (
        <div key={i}>
          <b>{x.title}</b>
          <article>{x.text}</article>
          <button type="button" onClick={() => apply(x.text)}>
            이 글로 시작하기
          </button>
        </div>
      ))}
    </details>
  );
}

function Recovered({ w, apply = undefined }: any) {
  return (
    <details>
      <summary>선생님이 복원한 자료 · {w.recovered.title}</summary>
      <article>{w.recovered.body}</article>
      {w.recovered.images.map((p) => (
        <Photo key={p} picture={p} />
      ))}
      {apply && w.recovered.body && (
        <button
          type="button"
          onClick={async () => {
            if (await askFirst("복원한 글로 편집창을 채울까요?"))
              apply(w.recovered.body);
          }}
        >
          편집창에 불러오기
        </button>
      )}
    </details>
  );
}
function Recover({ refresh }) {
  const { send, msg } = useApp(),
    [slot, pick] = state("manual"),
    [preview, set] = state<any>(),
    [sid, choose] = state(""),
    [busy, wait] = state(false);
  async function run(row?: any) {
    if (
      !(await askFirst(
        row
          ? row.copyOnly
            ? "현재 작품을 유지하고 복원 자료로 첨부할까요?"
            : "선택한 학생의 작품만 복원할까요? 승인 전 상태로 돌아갑니다."
          : "전체 학급을 되돌리면 학생 접속과 전시가 종료되고 다시 검수가 필요합니다. 진행할까요?",
      ))
    )
      return;
    wait(true);
    const d = await send("recover", {
      slot,
      stamp: preview.stamp,
      work: row?.work,
      target: row?.cid,
      sid: row?.sid,
    });
    set(null);
    refresh();
    wait(false);
    if (d) msg("복원 완료 · 변경 직전 자료도 보존했습니다.");
  }
  return (
    <section id="recover4" className="hint stack">
      <b>자료 복원</b>
      <button
        disabled={busy}
        onClick={async () => {
          if (await send("savePoint")) {
            msg("수업 중 백업을 갱신했습니다.");
            refresh();
            set(null);
          }
        }}
      >
        지금 수업 중 백업 갱신
      </button>
      <select
        disabled={busy}
        aria-label="복원 지점"
        value={slot}
        onChange={(e) => {
          pick(e.target.value);
          set(null);
          choose("");
        }}
      >
        <option value="manual">수동 백업</option>
        <option value="receipt">작품별 제출 직후</option>
        <option value="period">수업 중 백업</option>
        <option value="daily">하루 첫 주요 작업 전</option>
        <option value="rescue">지난 복원 직전</option>
      </select>
      <button
        disabled={busy}
        onClick={async () => {
          wait(true);
          set((await send("previewRestore", { slot }))?.preview);
          wait(false);
        }}
      >
        복원 미리보기
      </button>
      {preview && (
        <>
          <small>
            복원할 때마다 직전 상태 한 개를 별도로 보관합니다.{" "}
            {preview.at ? new Date(preview.at).toLocaleString("ko") : ""}
          </small>
          {slot !== "receipt" && (
            <>
              <p>
                학생 / 대회 / 작품 / 심사평
                <br />
                {preview.before.join(" / ")} → {preview.after.join(" / ")}
              </p>
              <button disabled={busy} onClick={() => run()}>
                학급 전체 복원
              </button>
            </>
          )}
          <select
            value={sid}
            aria-label="복원 학생"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">전체 학생</option>
            {Array.from(
              new Map<string, string>(
                preview.rows.map((x) => [x.sid, x.student]),
              ),
            ).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {preview.rows
            .filter((x) => !sid || sid === x.sid)
            .map((x) => (
              <details key={x.work}>
                <summary>
                  {x.student} · {x.course} · {x.title}
                </summary>
                <small>
                  {x.at ? new Date(x.at).toLocaleString("ko") : ""} · 사진{" "}
                  {x.photos}장
                </small>
                <ChangeText a={x.before} b={x.body} />
                <article>{x.body}</article>
                <button disabled={!x.allowed || busy} onClick={() => run(x)}>
                  {x.copyOnly ? "복원본 따로 첨부" : "이 작품만 복원"}
                </button>
              </details>
            ))}
        </>
      )}
    </section>
  );
}
