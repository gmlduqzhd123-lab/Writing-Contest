"use client";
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
import { formats, formatOptions, lessons } from "../lib/lessons";
import { combine, divide, applyParts } from "../lib/parts";
import { limits, timeLeft, allowedReview } from "../lib/model";
import { get, set, del, keys, delMany } from "idb-keyval";
import QRCode from "qrcode";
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
import { motion } from "motion/react";
type Data = {
  teacher?: boolean;
  student?: string;
  name?: string;
  rooms?: { name: string; code: string }[];
  room?: Room;
};
const Ctx = createContext<any>({});
const useApp = () =>
  useContext(Ctx) as {
    r: Room;
    c: Contest;
    id: string;
    go: (t: string) => void;
    send: (a: string, o?: any) => Promise<any>;
    pick: (cid: string, t: string) => void;
    msg: (s: string) => void;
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
    <span className="timer">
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
        {data.rooms.length === 0 && (
          <p>
            첫 학급을 만들면 이곳에 나타나요.
            <br />
            <button
              className="bare"
              onClick={() => {
                if (confirm("비어 있는 선생님 계정을 삭제할까요?"))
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
                  alert("명단을 읽지 못했어요.");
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
  const [data, setData] = state<Data>({}),
    [tab, setTab] = state("home"),
    [cid, choose] = state(""),
    [code, joinCode] = state(""),
    [message, msg] = state(""),
    [busy, wait] = state(false),
    [guide, help] = state(false);
  const syncTag = useRef(""),
    rev = useRef(0),
    r = data.room!,
    c = r?.contests.find((t) => t.id === cid) || r?.contests[0];
  const latestRoom = useRef(r);
  latestRoom.current = r;
  function go(v) {
    if (
      v !== "home" &&
      ["student", "class", "manage"].includes(v) &&
      document.querySelector('[data-saving="true"]') &&
      !confirm(
        "서버에 저장 중입니다. 이 기기에 남은 임시 저장본으로 이어서 쓸까요?",
      )
    )
      return;
    if (v === "board") msg("");
    setTab(v);
    window.scrollTo(0, 0);
  }
  function pick(k, t) {
    choose(k);
    go(t);
  }
  async function login(a, v = {}) {
    wait(true);
    rev.current++;
    syncTag.current = "";
    try {
      const d = await request(a, v);
      if (a === "logout" || a === "eraseAccount") {
        await clearDevice();
        setData({});
        choose("");
        history.replaceState(null, "", "/");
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
      msg(e.message);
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
        ...v,
        tag: baseTag,
      });
      if (d.patch) d.room = combine(applyParts(divide(baseRoom), d.patch));
      if (tick === rev.current && d.tag) syncTag.current = d.tag;
      if (tick === rev.current && d.room) setData((old) => ({ ...old, ...d }));
      if (a === "delete") {
        setData(d);
        go("classes");
      }
      if (a === "create") pick(d.room.contests[0].id, "manage");
      return d;
    } catch (e: any) {
      msg(e.message);
      return null;
    }
  }
  effect(() => {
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
        const d = await request("sync", { code: r.code, tag: syncTag.current });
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
          await login("logout");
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
    document.addEventListener("visibilitychange", watch);
    window.addEventListener("online", watch);
    return () => {
      closed = true;
      stream?.close();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", watch);
      window.removeEventListener("online", watch);
    };
  }, [r?.code, tab]);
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
  return (
    <Ctx.Provider
      value={{ r, c, id: data.student || "teacher", go, pick, send, msg }}
    >
      {tab !== "board" && (
        <header>
          <div>
            <button className="brand" onClick={home}>
              <span>
                <Feather size={21} />
              </span>
              엽쌤스쿨 <b>글쓰기 대회</b>
            </button>
            <nav>
              {data.teacher && r && (
                <button
                  onClick={() => {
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
                <button aria-label="로그아웃" onClick={() => login("logout")}>
                  <LogOut size={18} />
                </button>
              )}
            </nav>
          </div>
        </header>
      )}
      {tab === "home" ? (
        <Home open={go} trial={() => login("demo")} />
      ) : (
        <main className={tab === "board" ? "full" : ""}>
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
          {r && ["create", "copy", "settings"].includes(tab) && (
            <Editor tab={tab} />
          )}
          {r && tab === "roster" && <Roster />}
          {data.student && r && <StudentTools />}
          {r && tab === "student" && <StudentHome />}
          {c && tab === "manage" && <Manage />}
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
          {c && tab === "board" && <Board />}
          {r && tab === "book" && <Book />}
        </main>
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
  const { r, pick, go, send } = useApp();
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
            <button onClick={() => go("book")}>
              <BookOpen size={16} />
              작품집
            </button>
          </div>
        </div>
        <div className="join">
          <Qr code={r.code} />
          <strong>{r.code}</strong>
        </div>
      </div>
      <div className="between">
        <h2>우리 반 대회</h2>
        <button className="soft" onClick={() => send("read")}>
          새로고침
        </button>
      </div>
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
      <div className="cards">
        {r.contests.map((c) => (
          <section className="panel" key={c.id}>
            <span className="tag">
              {c.stored ? "보관함 · " : ""}
              {stages[c.stage]}
            </span>
            <h3>{c.name}</h3>
            {c.stored ? (
              <button onClick={() => send("storeContest", { cid: c.id })}>
                보관 해제
              </button>
            ) : (
              <>
                <p>
                  {c.mode} · 제출 {c.works.filter((w) => w.submitted).length}편
                </p>
                <div className="row">
                  <button
                    className="primary"
                    onClick={() => pick(c.id, "manage")}
                  >
                    대회 관리
                  </button>
                  <button onClick={() => pick(c.id, "board")}>전자칠판</button>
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
function Progress() {
  const { r, id } = useApp();
  return (
    <section className="panel">
      {r.roster.map((s) => {
        const rows = r.contests
          .slice()
          .reverse()
          .flatMap((t) => {
            const w = t.works.find((w) => w.author === s.id);
            const a = t.ranks.find((x) => x.work === w?.id);
            return w && a ? [{ t, w, a }] : [];
          });
        return (
          <details key={s.id}>
            <summary>
              {s.name} · {rows.length}편 ·{" "}
              {sum(
                rows.map(
                  ({ t, w }) =>
                    t.reward *
                    (Number(!!t.awards[w.id]) +
                      Number(!!t.awardsExtra?.[s.id])),
                ),
              )}
              {r.unit}
            </summary>
            <p>
              총 {sum(rows.map((x) => units(x.w.body).chars))}자 · 심사{" "}
              {sum(
                rows.map(
                  (x) => x.t.reviews.filter((v) => v.by === s.id).length,
                ),
              )}
              건
            </p>
            <Portfolio rows={rows} student={s} />
            {rows.map(({ t, w, a }, i) => {
              const prev = rows
                .slice(0, i)
                .reverse()
                .find(
                  (x) =>
                    JSON.stringify(x.t.rubric) === JSON.stringify(t.rubric) &&
                    t.weight === x.t.weight &&
                    t.method === x.t.method,
                );
              return (
                <div className="item" key={t.id}>
                  <b>
                    {t.name} · {w.title}
                  </b>
                  <progress max={100} value={a.percent} />
                  <span>
                    {a.percent}점{" "}
                    {prev &&
                      " · 이전 대비 " +
                        (a.percent >= prev.a.percent ? "+" : "") +
                        round(a.percent - prev.a.percent)}{" "}
                    {t.awards[w.id]} {t.awardsExtra?.[s.id]} ·{" "}
                    {(Number(!!t.awards[w.id]) +
                      Number(!!t.awardsExtra?.[s.id])) *
                      t.reward}
                    {r.unit}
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
          onClick={() => {
            if (confirm("모든 학생 기기에서 접속을 종료할까요?"))
              send("logoutAll");
          }}
        >
          전체 로그아웃
        </button>
        <button onClick={() => see("")}>번호 모두 가리기</button>
      </div>
      <details>
        <summary>
          학년 말 자료 정리 · 사진 {r.uploads?.length || 0}/600장
        </summary>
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
              printPages(
                "개인 입장 카드",
                r.roster.map((x, i) => [
                  x.name,
                  "참가 코드 " + r.code,
                  "개인 입장번호 " + x.pin,
                  location.origin + "/?join=" + r.code,
                ]),
                "cards",
              )
            }
          >
            입장 카드 인쇄
          </button>
          <button
            onClick={() => {
              const name = prompt("추가할 학생 이름 또는 번호");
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
                onClick={() => {
                  const name = prompt("이름 또는 번호", s.name);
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
                confirm("현재 학급 자료로 이전 백업을 교체합니다.") &&
                (await send("backup"))
              )
                alert("이 학급의 복원 지점을 저장했습니다.");
            }}
          >
            학급 백업
          </button>
          <button
            onClick={async () => {
              if (
                confirm(
                  "최근 백업 시점으로 되돌리면 이후 수정 내역이 사라집니다. 복원할까요?",
                ) &&
                (await send("restore"))
              )
                alert("학급을 복원했습니다.");
            }}
          >
            백업 복원
          </button>
        </div>
        <button
          className="danger"
          onClick={() => {
            if (
              prompt(
                "작품, 심사평과 학급을 영구 삭제합니다. 참가 코드를 입력하세요.",
              ) === r.code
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
  const [o, put] = state<Options>(() =>
    tab === "create"
      ? preset()
      : { ...c, name: c.name + (tab === "copy" ? " 사본" : "") },
  );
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
  const submit = async () => {
    if (
      (await send(tab === "settings" ? "settings" : "create", {
        options: {
          ...o,
          prompts: o.prompts.map((p) => p.trim()).filter(Boolean),
        },
      })) &&
      tab === "settings"
    )
      go("manage");
  };
  return (
    <>
      <h2>{tab === "settings" ? "대회 설정" : "새로운 글쓰기 대회"}</h2>
      <div className="split">
        <section className="panel stack">
          <h3>01　대회 양식</h3>
          <div className="cols">
            {titles.map((name, i) => (
              <button
                className={o.kind === i ? "primary" : ""}
                key={name}
                onClick={() => put(preset(i))}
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
          <Field label="수업 모드">
            <Select
              items={formats}
              value={o.format || formats[0]}
              set={(f) => patch(formatOptions(f))}
            />
          </Field>
          <Estimate o={o} r={r} />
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
          {numerical(
            "학급 공동 목표 · 완료할 심사 수 (0은 사용 안 함)",
            "goal",
            2500,
          )}
          <Select
            value={o.judging}
            set={(v) => patch({ judging: v, format: "직접 설정" })}
            items={judging}
          />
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
          <Field label="점수 계산">
            <Select
              value={o.method}
              items={methods}
              set={(v) => patch({ method: v })}
            />
          </Field>
          {o.format === "감상 중심" ? (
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
          <button className="primary" onClick={submit}>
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
  const { r, c, send, go, msg } = useApp(),
    n = c.stage;
  const pending = c.works.filter((w) => w.submitted && !w.approved);
  const assigned = Object.values(c.tasks).flat().length,
    done = c.reviews.filter((v) => v.by !== "teacher" && !v.invalid).length;
  const ranks = grade(c);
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
      <div className="between">
        <h2>{c.name}</h2>
        <div className="row">
          <button
            onClick={() => document.querySelector(".live")?.scrollIntoView()}
          >
            현황판
          </button>
          <button onClick={() => send("read")}>새로고침</button>
          <button className="dark" onClick={() => go("board")}>
            <Maximize size={17} />
            전자칠판
          </button>
        </div>
      </div>
      <div className="steps">
        {stages.map((s, i) => (
          <span className={i === n ? "active" : ""} key={s}>
            {i + 1} {s}
          </span>
        ))}
      </div>
      <div className="panel stack">
        <div className="between">
          <h3>
            {stages[n]}
            {n === 1 && <Timer c={c} />}
          </h3>
          <div className="row">
            {n > 0 && (
              <button
                onClick={() => {
                  if (
                    confirm(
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
            {n < 6 && (
              <button
                className="primary"
                onClick={() => {
                  if (
                    (n !== 1 ||
                      c.works.filter((w) => w.submitted).length >=
                        r.roster.filter((x) => !x.absent).length ||
                      confirm(
                        "미제출 학생은 심사에서 제외됩니다. 계속할까요?",
                      )) &&
                    (n !== 4 || confirm("작가에게 점수와 상을 공개할까요?"))
                  )
                    send("next", { stage: n });
                }}
              >
                {
                  [
                    "글쓰기 시작",
                    "상호 심사 시작",
                    "교사 심사로",
                    "결과 확정",
                    "시상식 공개",
                    "되돌아보기 시작",
                  ][n]
                }{" "}
                <ArrowRight size={17} />
              </button>
            )}
          </div>
        </div>
        <div className="row">
          {n < 5 && (
            <button onClick={() => send("suspend")}>
              {c.suspended ? "수업 재개" : "수업 중단"}
            </button>
          )}
          {c.canUndo && (
            <button
              onClick={() => {
                if (
                  confirm(
                    "단계 변경 직전으로 복원하면 이후 입력이 교체됩니다. 복원할까요?",
                  )
                )
                  send("undo");
              }}
            >
              자동 백업 복원 · {new Date(c.savedAt!).toLocaleTimeString("ko")}
            </button>
          )}
          {n >= 5 && (
            <button onClick={() => send("storeContest")}>
              {c.stored ? "대회 보관 해제" : "대회 별도 보관"}
            </button>
          )}
          {[2, 3].includes(n) && (
            <button
              onClick={() => {
                if (
                  confirm(
                    "미완료 심사를 다른 학생에게 배정하고 대체 인원이 없으면 가능한 범위에서 제외할까요?",
                  )
                )
                  send("rebalance");
              }}
            >
              미완료 일괄 재배정
            </button>
          )}
          {n === 2 && c.format === "예선·결선" && !c.finalists && (
            <button className="gold" onClick={() => send("finalRound")}>
              결선 시작
            </button>
          )}
          {c.finalists && <b>결선 {c.finalists.length}작품</b>}
        </div>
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
            ["확인할 한 줄 평", c.reviews.filter((v) => v.flag).length + "건"],
          ].map(([x, v]) => (
            <div key={x}>
              <small>{x}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="row">
          {n < 2 && (
            <button onClick={() => go("settings")}>
              <Settings size={17} />
              대회 설정
            </button>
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
                  onClick={() => {
                    if (
                      confirm(
                        "종이로 완성한 미등록 학생 작품을 일괄 등록할까요? 화면에 표시되는 번호를 해당 종이에 적으세요.",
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
          {[2, 3].includes(n) && (
            <button className="gold" onClick={() => go("judge")}>
              교사 채점하기
            </button>
          )}
          {n >= 2 && (
            <button onClick={() => go("results")}>결과 분석 · 출력</button>
          )}
          {n >= 5 && <button onClick={() => go("book")}>작품집 만들기</button>}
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
                    c.works.filter((w) => w.prompt === p || w.extraPrompt === p)
                      .length
                  }
                  명
                </b>
              </div>
            ))}
          </details>
        )}
        {n === 4 && (
          <div className="hint">
            동점은 공동 순위로 계산했습니다. 아래 수상 내역을 검토한 뒤 시상식을
            공개하세요.
          </div>
        )}
      </div>
      <LivePanel />
      {c.featured && (
        <details className="panel">
          <summary>
            함께 고쳐 쓴 문장 · {Object.keys(c.sharedEdits || {}).length}명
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
      {n >= 2 && <ReviewAudit />}
      {(n === 4 || n === 6) && <AwardLab />}
      <div className="between">
        <h2>작품 관리</h2>
        {[1, 2, 3].includes(n) && !!pending.length && (
          <button
            onClick={() => {
              if (
                confirm("작품에 이름이나 민감한 정보가 없는지 모두 확인했나요?")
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
                  {r.roster.find((s) => s.id === w.author)?.name} · {w.pen} ·{" "}
                  {numberOf(w)}
                </small>
                <b>{w.title || "작성 중"}</b>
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
                        <button onClick={() => send("approve", { work: w.id })}>
                          승인
                        </button>
                      )}
                      <button
                        onClick={() =>
                          send("approve", { work: w.id, refuse: true })
                        }
                      >
                        돌려주기
                      </button>
                    </>
                  )}
                {n === 3 && !!c.bonus && (
                  <button
                    onClick={() => {
                      const v = prompt("가산점 (최대 " + c.bonus + ")");
                      if (v !== null) send("extra", { work: w.id, value: +v });
                    }}
                  >
                    가산점 {c.extras[w.id] || 0}
                  </button>
                )}
                {n >= 4 && w.approved && (
                  <>
                    <b>
                      {ranks.find((v) => v.work === w.id)?.rank}위 · 추천{" "}
                      {
                        Object.values(c.votes || {}).filter((k) => k === w.id)
                          .length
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
                    onClick={() => {
                      const lesson =
                        c.featured === w.id
                          ? ""
                          : prompt(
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
                    <button
                      onClick={() => {
                        const text = prompt(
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
                <Gallery w={w} />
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
      {n >= 2 && (
        <>
          <h2>심사 관리</h2>
          <div className="panel">
            {Object.entries(c.tasks).map(([sid, ids]) => {
              const missing = ids.filter(
                (k) =>
                  !c.reviews.some(
                    (x) => x.by === sid && x.work === k && !x.invalid,
                  ),
              );
              return (
                <details key={sid}>
                  <summary>
                    {r.roster.find((x) => x.id === sid)?.name}　
                    {ids.length - missing.length} / {ids.length}편
                  </summary>
                  {missing.map((k) => (
                    <p key={k}>
                      미완료 · {numberOf(c.works.find((w) => w.id === k)!)}{" "}
                      {n < 4 && (
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                "결석 등으로 완료하지 못한 심사를 집계에서 제외할까요? 점수는 만점 대비 비율로 비교합니다.",
                              )
                            )
                              send("excuse", { sid, work: k });
                          }}
                        >
                          미완료 제외
                        </button>
                      )}
                      {n < 4 && (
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
            <p>점수 조정과 심사평 검토는 위쪽 심사 점검에서 진행하세요.</p>
          </div>
        </>
      )}
      <details>
        <summary>운영 기록</summary>
        {c.log.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </details>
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
        {c.stage < 5 ? (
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
  const { r, id, pick, send } = useApp();
  return (
    <>
      <section className="banner">
        <div>
          <small>{r.name}</small>
          <h1>{r.roster[0].name} 작가실</h1>
          <button onClick={() => send("read")}>대회 새로고침</button>
        </div>
        <Feather size={80} />
      </section>
      <h2>참여할 대회</h2>
      {!r.contests.length && <p>선생님이 대회를 시작하면 여기에 나타나요.</p>}
      <div className="cards">
        {r.contests.map((t) => {
          const w = t.works.find((x) => x.author === id);
          const mine = t.reviews.filter((x) => x.by === id && !x.invalid);
          return (
            <div className="panel stack" key={t.id}>
              <div className="between">
                <b className="tag">{stages[t.stage]}</b>
                {t.stage === 1 && <Timer c={t} />}
              </div>
              <h3>{t.name}</h3>
              <small>{t.rule}</small>
              {!!t.goal && (
                <b>
                  공동 목표 · {t.classTotal || 0}/{t.goal}건{" "}
                  {(t.classTotal || 0) >= t.goal && "달성!"}
                </b>
              )}
              {!t.stage && (
                <p>{new Date(t.start).toLocaleString("ko")} 시작 예정</p>
              )}
              {(t.stage === 1 || t.late?.includes(id)) &&
                !t.suspended &&
                (w?.submitted ? (
                  <p>✓ 제출 완료 · {numberOf(w)}</p>
                ) : (
                  <button
                    className="primary"
                    onClick={() => pick(t.id, "write")}
                  >
                    {w ? "이어서 쓰기" : "작품 쓰기"}
                  </button>
                ))}
              {t.suspended && <p>선생님이 수업을 잠시 멈췄어요.</p>}
              {t.featured && (
                <details>
                  <summary>함께 읽고 고치기</summary>
                  <p>{t.lesson}</p>
                  {t.selectedEdit && (
                    <p className="hint">함께 고친 문장 · {t.selectedEdit}</p>
                  )}
                  <button
                    onClick={() => {
                      const text = prompt(
                        "함께 고쳐 쓸 문장을 제안하세요.",
                        t.sharedEdits?.[id] || "",
                      );
                      if (text) send("propose", { cid: t.id, text });
                    }}
                  >
                    고친 문장 제안하기
                  </button>
                  <article>
                    {t.works.find((w) => w.id === t.featured)?.body}
                  </article>
                </details>
              )}
              {t.stage === 3 && <p>선생님이 채점하고 있어요.</p>}
              {t.stage === 2 &&
                !t.suspended &&
                (t.tasks[id]?.length ? (
                  <button
                    className="primary"
                    onClick={() => pick(t.id, "review")}
                  >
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
        })}
      </div>
      <h2>나의 성장 기록</h2>
      <button
        onClick={() => {
          const text = prompt(
            "작가 소개 · 실명이나 연락처는 적지 마세요.",
            r.roster[0].bio || "",
          );
          if (text !== null) send("profile", { text });
        }}
      >
        작가 소개 쓰기
      </button>
      <Progress />
    </>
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
  const { r, c, id, go, send, msg } = useApp();
  const existing = c.works.find((w) => w.author === id);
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
  const draftRef = useRef(v);
  draftRef.current = v;
  const [status, info] = state(""),
    [ready, start] = state(false),
    [sending, wait] = state(false),
    [focus, big] = state(false),
    [size, font] = state(19),
    [fold, collapse] = state(!!existing?.prompt),
    [planning, planView] = state(false);
  const version = useRef(existing?.version),
    save = useRef(Promise.resolve<any>(null)),
    submitted = useRef(false);
  const patch = (p: any) => update((x) => ({ ...x, ...p }));
  effect(() => {
    get(key)
      .then((obj) => {
        if (
          obj &&
          !existing?.submitted &&
          (obj.version === version.current || !existing)
        )
          update(obj);
      })
      .finally(() => start(true));
  }, []);
  const sync = (a: string, data: any) => {
    save.current = save.current
      .then(async () => {
        if (submitted.current) return;
        const out = await send(a, { ...data, version: version.current });
        if (out) {
          version.current = out.room.contests
            .find((x) => x.id === c.id)
            .works.find((x) => x.author === id).version;
          if (a !== "submit")
            await set(key, {
              ...draftRef.current,
              version: version.current,
            }).catch(() => {});
          info("✓ 서버 저장 완료 · " + new Date().toLocaleTimeString("ko"));
          if (a === "submit") {
            submitted.current = true;
            await del(key);
            go("student");
          }
        } else info("기기에 임시 저장 · 서버 저장 다시 시도");
        return out;
      })
      .catch(() => info("저장 실패 · 연결을 확인하세요."));
    return save.current;
  };
  effect(() => {
    if (!ready || existing?.submitted || submitted.current) return;
    set(key, { ...v, version: version.current }).catch(() =>
      info("기기 저장 공간을 확인해 주세요."),
    );
    if (
      !v.pen.trim() ||
      !v.prompt ||
      (existing && JSON.stringify(existing) === JSON.stringify(v))
    )
      return;
    info("저장 중…");
    const t = setTimeout(() => sync("draft", v), 1300);
    const online = () => sync("draft", v);
    window.addEventListener("online", online);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", online);
    };
  }, [v, ready]);
  const metrics = units(v.body);
  if ((c.stage !== 1 && !c.late?.includes(id)) || existing?.submitted)
    return <p>글쓰기가 끝났어요. 작가실로 돌아가세요.</p>;
  return (
    <form
      className={"writer stack " + (focus ? "concentrate" : "")}
      data-saving={
        !submitted.current &&
        !sending &&
        (status === "저장 중…" || status.includes("다시 시도"))
      }
      onSubmit={async (e) => {
        e.preventDefault();
        const issues = limits(c, v, id);
        if (c.policy === "엄격형" && issues.length)
          return msg(issues.join(" · "));
        if (
          c.policy === "권장형" &&
          issues.length &&
          !confirm(issues.join(" · ") + "\n그래도 제출할까요?")
        )
          return;
        if (
          !sending &&
          confirm(
            "제출한 뒤에는 선생님이 돌려주셔야 수정할 수 있어요. 제출할까요?",
          )
        ) {
          wait(true);
          await sync("submit", { ...v, confirmed: true });
          wait(false);
        }
      }}
    >
      <div className="between">
        <h2>{c.name}</h2>
        <Timer c={c} />
      </div>
      <div className="row">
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
            onChange={(e) => {
              if (confirm("현재 본문을 이전 버전으로 바꿀까요?"))
                patch({ body: existing.drafts![+e.target.value] });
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
                  onClick={() => patch({ prompt: p, extraPrompt: "" })}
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
      <div className={planning ? "plan-grid" : ""}>
        {planning && (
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
        <div className="paper stack">
          <div className="between">
            <b>
              {[v.prompt, v.extraPrompt].filter(Boolean).join(" + ") ||
                "나의 첫 문장"}
            </b>
            <div className="row">
              <button type="button" onClick={() => big(!focus)}>
                {focus ? "집중 해제" : "집중 모드"}
              </button>
              <button
                type="button"
                onClick={() => font(size >= 27 ? 17 : size + 2)}
              >
                가+
              </button>
            </div>
          </div>
          <input
            placeholder="작품 제목"
            required
            value={v.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
          {c.mode !== modes[2] && (
            <>
              <textarea
                className="manuscript"
                style={{ fontSize: size }}
                placeholder="어떤 일이 있었나요? 여기에 이야기를 써 보세요."
                rows={11}
                value={v.body}
                maxLength={18000}
                onChange={(e) => patch({ body: e.target.value })}
              />
              <small>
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
              <Field label="손글씨 또는 그림 첨부 · 이름을 가려 주세요">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length) {
                      wait(true);
                      try {
                        const all = [v.picture, ...(v.photos || [])].filter(
                          Boolean,
                        );
                        if (files.length + all.length > 5) {
                          msg("사진은 다섯 장까지 넣을 수 있어요.");
                          return;
                        }
                        for (const file of files) {
                          const result = await request("upload", {
                            code: r.code,
                            cid: c.id,
                            photo: await jpeg(file),
                          });
                          all.push(result.picture);
                          patch({ picture: all[0], photos: all.slice(1) });
                        }
                        msg("사진을 첨부했어요.");
                      } catch {
                        msg("사진을 확인하세요.");
                      } finally {
                        wait(false);
                      }
                    }
                  }}
                />
              </Field>
              {v.picture && (
                <>
                  <Gallery w={v} />
                  <button
                    type="button"
                    onClick={() => patch({ picture: "", photos: [] })}
                  >
                    사진 빼기
                  </button>
                </>
              )}
            </>
          )}
          {[modes[2], modes[3]].includes(c.mode) && (
            <label>
              <input
                type="checkbox"
                checked={!!v.paper}
                onChange={(e) => patch({ paper: e.target.checked })}
              />{" "}
              종이에 썼어요. 제출 후 작품 번호를 적어 주세요.
            </label>
          )}
          <details>
            <summary>글쓰기 도움</summary>
            <p>{lessons[c.kind].join(" · ")} </p>
          </details>
        </div>
      </div>
      <div className="between sticky">
        <small>{status}</small>
        <div className="row">
          <button type="button" onClick={() => sync("draft", v)}>
            임시 저장
          </button>
          <button className="primary" disabled={sending || c.suspended}>
            작품 제출
          </button>
        </div>
      </div>
    </form>
  );
}
function Judge() {
  const { c, id } = useApp(),
    teacher = id === "teacher";
  const list = teacher
    ? c.works.filter((w) => w.approved).map((x) => x.id)
    : c.tasks[id] || [];
  const seen = c.reviews
    .filter((v) => v.by === id && !v.invalid)
    .map((v) => v.work);
  const [k, choose] = state(list.find((x) => !seen.includes(x)) || list[0]);
  const work = c.works.find((w) => w.id === k);
  if (!work || ![2, 3].includes(c.stage)) return <p>심사가 종료되었습니다.</p>;
  return (
    <>
      <div className="between">
        <h2>
          {teacher ? "교사 채점" : "심사위원 활동"}　{seen.length}/{list.length}
        </h2>
        <select
          aria-label="심사 작품"
          value={k}
          onChange={(e) => choose(e.target.value)}
        >
          {list.map((x) => (
            <option value={x} key={x}>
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
  const { c, id, send, msg, go } = useApp(),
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
          {w.body || (!w.picture ? "같은 번호의 종이 작품을 읽어 주세요." : "")}
        </article>
        <Gallery w={w} />
        <button
          type="button"
          onClick={() => {
            const q =
              window.getSelection()?.toString().trim() ||
              prompt("의견을 남길 문장을 작품에서 옮겨 적으세요.");
            if (q && w.body.includes(q)) {
              book.patch({ quote: q.slice(0, 250) });
              toggle(true);
            } else if (q) msg("작품에 있는 문장을 골라 주세요.");
          }}
        >
          선택한 문장에 의견 쓰기
        </button>
        {!teacher && w.author !== id && (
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
        {quote && (
          <div className="hint">
            {quote}
            <button type="button" onClick={() => book.patch({ quote: "" })}>
              인용 취소
            </button>
          </div>
        )}
        {!noScore &&
          rows.map((row, i) => {
            const select = (v: number) =>
              setMarks(marks.map((x, k) => (i === k ? v : x)));
            return (
              <div key={i}>
                <b>
                  {row.label} · {row.max}점
                </b>
                {teacher ? (
                  <input
                    type="number"
                    required
                    min={0}
                    max={row.max}
                    value={marks[i] === -1 ? "" : marks[i]}
                    onChange={(e) =>
                      select(e.target.value === "" ? -1 : +e.target.value)
                    }
                  />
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
  const { c, id, send, msg } = useApp(),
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
            {c.ranks[0]?.percent}점　{c.awards[w.id]} {c.awardsExtra?.[id]}
          </h3>
        </div>
        <Trophy size={55} />
      </div>
      <div className="panel">
        <h3>친구와 선생님의 한 줄 평</h3>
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
              {v.by === "teacher" ? "선생님" : "친구"} ·{" "}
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
                  onClick={() => {
                    const reason = prompt("선생님께 확인을 요청하는 이유");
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
                  onClick={() => {
                    const text =
                      window.getSelection()?.toString() ||
                      prompt("작품에서 간직할 문장을 그대로 적어 주세요.");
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
          {questions.map((q, i) => (
            <Field key={i} label={i === 2 ? lessons[c.kind].at(-1) : q}>
              <textarea
                rows={2}
                value={answers[i]}
                onChange={(e) =>
                  answer(answers.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
            </Field>
          ))}
          <div className="compare">
            <section>
              <b>처음 쓴 글</b>
              <article>{w.body}</article>
            </section>
            <Field label="고쳐 쓴 글">
              <textarea
                rows={10}
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </Field>
          </div>
          <article>
            {text.split("\n").map((line, i) => (
              <div key={i}>
                {w.body.includes(line) ? line : <mark>{line}</mark>}
              </div>
            ))}
          </article>
          <button
            className="primary"
            onClick={async () => {
              if (await book.commit("reflect", { answers, text, applied }))
                msg("고친 글과 생각을 보관했어요.");
            }}
          >
            되돌아보기 저장
          </button>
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
    ...c.reviews
      .filter(
        (v) =>
          v.work === scores[i].work &&
          v.by !== c.works.find((w) => w.id === v.work)?.author &&
          !v.invalid &&
          allowedReview(c, v),
      )
      .map(
        (v) =>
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
            onClick={() => excel(c.name, [columns, ...rows], c.reviews, c)}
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
  const { r, msg } = useApp();
  const all = r.contests
    .filter((c) => c.stage >= 5)
    .flatMap((c) =>
      c.works
        .filter((w) => w.approved)
        .map((w) => ({
          ...w,
          contest: c.name,
          notes: c.reviews
            .filter(
              (v) =>
                v.work === w.id && allowedReview(c, v) && v.by !== w.author,
            )
            .map((v) => v.note),
        })),
    );
  const consent = (w: Work) =>
    r.roster.find((s) => s.id === w.author)?.consent === true;
  const [ids, setIds] = state(all.filter(consent).map((x) => x.id)),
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
  async function prepare(native: boolean) {
    try {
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
        const links = [w.picture, ...(w.photos || [])].filter(Boolean);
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
        {sorted.map((w, i) => (
          <div className="between item" key={w.id}>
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
        ))}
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
          disabled={!chosen.length}
          onClick={() => prepare(false)}
        >
          작품집 PDF · 인쇄
        </button>
        <button disabled={!chosen.length} onClick={() => prepare(true)}>
          작품집 HWPX
        </button>
      </section>
    </div>
  );
}

async function clearDevice() {
  try {
    await delMany(
      (await keys()).filter(
        (k) => typeof k === "string" && /^(writing|wf)-/.test(k),
      ),
    );
  } catch {}
}
function StudentTools() {
  const { r, send, id } = useApp(),
    s = r.roster[0];
  return (
    <div className="toolbar">
      {r.notice && <b role="status">전체 공지 · {r.notice}</b>}
      {s.message && <span>선생님 말씀 · {s.message}</span>}
      <button
        className="soft"
        onClick={() => {
          const text = s.help
            ? ""
            : prompt("도움이 필요한 내용을 적어 주세요.", "도와주세요");
          if (text !== null) send("help", { text });
        }}
      >
        {s.help ? "도움 요청 취소" : "손들기 · 도움 요청"}
      </button>
    </div>
  );
}
function LivePanel() {
  const { c, r, send, go } = useApp();
  const [filter, choose] = state("전체"),
    [person, pick] = state(""),
    [mask, protect] = state(false);
  const rows = r.roster.map((s, i) => {
    const w = c.works.find((x) => x.author === s.id),
      tasks = c.tasks[s.id] || [],
      done = tasks.filter((k) =>
        c.reviews.some((v) => v.by === s.id && !v.invalid && v.work === k),
      ).length;
    const age = s.seen ? Math.floor((Date.now() - s.seen) / 60000) : null;
    const tag = s.absent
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
  function ask(action, label, value = "") {
    const text = prompt(label, value);
    if (text !== null) send(action, { sid, text });
  }
  const todo = Object.values(c.tasks).flat().length,
    done = sum(rows.map((x) => x.done));
  const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);
  const shown = rows.filter(
    (x) =>
      filter === "전체" ||
      x.tag === filter ||
      (filter === "미제출" && !x.s.absent && !x.w?.submitted) ||
      (filter === "미완료" && x.tasks.length > x.done),
  );
  return (
    <section className={"panel live" + (mask ? " masked" : "")}>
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
              ask("notice", "학급 전체에게 보낼 공지 · 비우면 해제", r.notice)
            }
          >
            전체 공지
          </button>
          <button
            onClick={() => {
              pick("");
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
          {focus.s.help && <b>도움 요청 · {focus.s.help}</b>}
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
                <button onClick={() => send("late", { sid })}>
                  {c.late?.includes(sid!) ? "추가 제출 취소" : "추가 제출 허용"}
                </button>
              )}
            <button
              onClick={() => {
                if (
                  confirm(
                    "출결을 변경할까요? 결석 시 미완료 심사는 재배정하거나 제외합니다.",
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
            <button
              onClick={() => ask("observe", "수업 관찰 기록", focus.s.observed)}
            >
              관찰 기록
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
function ReviewAudit() {
  const { c, r, send } = useApp();
  const [inspect, select] = state(""),
    [only, flag] = state(true);
  const items = c.reviews.filter(
    (x) =>
      x.by !== "teacher" &&
      (!inspect || inspect === x.by) &&
      (!only ||
        x.flag ||
        x.hidden ||
        x.report ||
        x.invalid ||
        (c.approveNotes && !x.approved)),
  );
  return (
    <details className="panel">
      <summary>
        심사 점검 · 검토 대기{" "}
        {
          c.reviews.filter(
            (x) =>
              x.by !== "teacher" &&
              (x.report || (c.approveNotes && !x.approved && !x.hidden)),
          ).length
        }
        건
      </summary>
      <select value={inspect} onChange={(e) => select(e.target.value)}>
        <option value="">전체 심사자</option>
        {r.roster.map((s) => {
          const a = c.reviews
              .filter((v) => v.by === s.id && !v.invalid)
              .map((v) => v.points),
            avg = sum(a) / Math.max(1, a.length);
          return (
            <option key={s.id} value={s.id}>
              {s.name} · {a.length}건 · 평균 {round(avg)}점 · 표준편차{" "}
              {round(
                Math.sqrt(
                  sum(a.map((n) => (n - avg) ** 2)) / Math.max(1, a.length),
                ),
              )}
            </option>
          );
        })}
      </select>
      <label>
        <input
          type="checkbox"
          checked={only}
          onChange={(e) => flag(e.target.checked)}
        />
        확인할 평만
      </label>
      {items.map((v) => (
        <div className="item" key={v.by + v.work}>
          <b>
            {r.roster.find((s) => s.id === v.by)?.name} → {v.work.slice(-5)} ·{" "}
            {v.points}점 {v.flag} {v.locked && "· 잠금"}{" "}
            {v.report && "· 신고 " + v.report}
          </b>
          <p>
            {v.quote} {v.note} {v.improve}
          </p>
          {v.history?.length ? (
            <details>
              <summary>수정 이력</summary>
              {v.history.map((x, i) => (
                <p key={i}>{x}</p>
              ))}
            </details>
          ) : null}
          <div className="row">
            {[
              ["승인 · 공개", { publish: true }],
              [v.hidden ? "숨김 해제" : "숨김", { hide: true }],
              ...(c.stage < 4
                ? [[v.invalid ? "점수 복원" : "점수 제외", {}]]
                : []),
              ...(c.stage === 2 ? [["수정 허용", { unlock: true }]] : []),
            ].map(([l, o]: any) => (
              <button
                key={l}
                onClick={() =>
                  send("moderate", { work: v.work, by: v.by, ...o })
                }
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      ))}
    </details>
  );
}

function Estimate({ o, r }: { o: Options; r: Room }) {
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
        한 명당 {Math.max(0, count)}편 · 약 {Math.max(0, count) * 2}분
      </b>
      <p>
        접수 예상 {n}명 · 작품당 약 {round((count * total) / Math.max(n, 1))}회
        평가 · 편당 2분 기준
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
      {[w.picture, ...(w.photos || [])].filter(Boolean).map((p) => (
        <Photo key={p} picture={p} />
      ))}
    </>
  );
}
function useNotebook(work: string, initial: any) {
  const { r, c, id, send } = useApp();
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
    [status, info] = state(remote ? "임시 저장본 복원" : "");
  const dirty = useRef(false),
    latest = useRef<any>(null),
    ongoing = useRef(Promise.resolve<any>(null)),
    finished = useRef(false);
  effect(() => {
    let active = true;
    get(key)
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
    set(key, obj).catch(() => info("기기 저장 공간을 확인하세요."));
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
    window.addEventListener("online", sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", sync);
    };
  }, [data]);
  async function commit(action: string, payload: any) {
    finished.current = true;
    await ongoing.current;
    const result = await send(action, payload);
    if (result) {
      if (action === "reflect") finished.current = false;
      await del(key).catch(() => {});
      dirty.current = false;
      info("저장 완료");
    } else finished.current = false;
    return result;
  }
  return { data, patch, status, commit, dirty };
}

function Portfolio({ rows, student: s }) {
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
    months[m] = (months[m] || 0) + units(w.revision || w.body).chars;
    (genres[titles[t.kind]] ??= []).push(a.percent);
    const reviews = t.reviews.filter((v) =>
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
    const entries = t.reviews.filter((v) =>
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
  const report = [
    s.name + " 작가의 성장 기록",
    s.bio || "",
    ...Object.entries(months).map(([m, n]) => m + " · " + n + "자"),
    ...grouped.map(([q, v]) => q + " · " + avg(v) + "%"),
    "기억할 칭찬",
    ...plus.slice(-5),
    "다음 글에서 바꿀 점",
    ...opinions.slice(-5),
    s.observed || "",
  ];
  const reviews = rows.reduce(
    (a, x) => a + x.t.reviews.filter((v) => v.by === s.id && !v.invalid).length,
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
              .map((x) => units(x.w.revision || x.w.body).lines),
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
            onClick={() => {
              const text = prompt(
                "관찰 기록 · 상담 보고서에 포함됩니다.",
                s.observed || "",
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
                  for (const { w } of rows) {
                    const photos = [w.picture, ...(w.photos || [])].filter(
                      Boolean,
                    );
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
                  alert("사진을 불러오지 못했습니다. 다시 시도해 주세요.");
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
    send("observe", { sid: s.id, text });
  }
}
