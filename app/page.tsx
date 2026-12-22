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
import { get, set, del } from "idb-keyval";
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
  return src ? <img className="photo" src={src} alt="작품 사진" /> : null;
}
function Timer({ c }: { c: Contest }) {
  const [, tick] = state(0);
  effect(() => {
    const i = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(i);
  }, []);
  return (
    <span className="timer">
      <Clock3 size={19} /> {timeText(left(c))}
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
  const rev = useRef(0),
    r = data.room!,
    c = r?.contests.find((t) => t.id === cid) || r?.contests[0];
  function go(v) {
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
    try {
      const d = await request(a, v);
      if (a === "logout" || a === "eraseAccount") {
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
    const tick = ++rev.current;
    try {
      const d = await request(a, { code: r?.code, cid: c?.id, ...v });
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
      !["student", "manage", "board", "class", "review", "write"].includes(tab)
    )
      return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const n = rev.current;
      try {
        const d = await request("read", { code: r.code });
        if (n === rev.current) setData((old) => ({ ...old, ...d }));
      } catch (e: any) {
        msg(e.message);
      }
    }, 8000);
    return () => clearInterval(t);
  }, [r?.code, tab]);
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
          {r && tab === "student" && <StudentHome />}
          {c && tab === "manage" && <Manage />}
          {c && tab === "write" && <Writer key={c.id} />}
          {c && ["review", "judge"].includes(tab) && <Judge />}
          {c && tab === "results" && <Results />}
          {c && tab === "reflect" && <Reflection />}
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
            <span className="tag">{stages[c.stage]}</span>
            <h3>{c.name}</h3>
            <p>
              {c.mode} · 제출 {c.works.filter((w) => w.submitted).length}편
            </p>
            <div className="row">
              <button className="primary" onClick={() => pick(c.id, "manage")}>
                대회 관리
              </button>
              <button onClick={() => pick(c.id, "board")}>전자칠판</button>
              <button onClick={() => pick(c.id, "copy")}>복제</button>
            </div>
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
              {sum(rows.map((x) => (x.t.awards[x.w.id] ? x.t.reward : 0)))}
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
                    {t.awards[w.id]}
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
  return (
    <>
      <h2>학급 관리 · {r.name}</h2>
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
              {s.name} · {s.pin}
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
          <Select
            value={o.judging}
            set={(v) => patch({ judging: v })}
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
          {o.method === methods[1] ? (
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
  const [show, setShow] = state(false);
  return (
    <>
      <div className="between">
        <h2>{c.name}</h2>
        <div className="row">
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
                        ? "심사 기록을 초기화하고 글쓰기로 돌아갈까요?"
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
      <div className="between">
        <h2>작품 관리</h2>
        {n === 1 && !!pending.length && (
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
                {w.submitted && n === 1 && (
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
                <Photo picture={w.picture} />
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
            <button onClick={() => setShow(!show)}>
              {show ? "표시된 심사만" : "전체 심사평 보기"}
            </button>
            {c.reviews
              .filter((v) => show || v.flag || v.invalid)
              .map((v) => (
                <div className="item" key={v.by + v.work}>
                  <small>
                    {r.roster.find((s) => s.id === v.by)?.name || "선생님"} →{" "}
                    {v.work.slice(-5)} · {v.points}점 · {v.flag}
                  </small>
                  <p>{v.note}</p>
                  {n < 4 && (
                    <div className="row">
                      {[true, false].map((hide) => (
                        <button
                          key={String(hide)}
                          onClick={() =>
                            send("moderate", { work: v.work, by: v.by, hide })
                          }
                        >
                          {hide
                            ? v.hidden
                              ? "평 공개"
                              : "평 숨기기"
                            : v.invalid
                              ? "점수 복원"
                              : "점수 제외"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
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
  const prizes = c.ranks.filter((x) => c.awards[x.work]).reverse(),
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
              {c.reviews.filter((v) => v.by !== "teacher").length} /{" "}
              {Object.values(c.tasks).flat().length}건
            </p>
            <div className="row">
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
                  <div className="celebrate">
                    ✧　✦　 {c.awards[w.id]} 　✦　✧
                  </div>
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
                      <Photo picture={w.picture} />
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
          const mine = t.reviews.filter((x) => x.by === id);
          return (
            <div className="panel stack" key={t.id}>
              <div className="between">
                <b className="tag">{stages[t.stage]}</b>
                {t.stage === 1 && <Timer c={t} />}
              </div>
              <h3>{t.name}</h3>
              <small>{t.rule}</small>
              {!t.stage && (
                <p>{new Date(t.start).toLocaleString("ko")} 시작 예정</p>
              )}
              {t.stage === 1 &&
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
              {[2, 3].includes(t.stage) &&
                (t.tasks[id]?.length ? (
                  <button
                    className="primary"
                    onClick={() => pick(t.id, "review")}
                  >
                    심사위원 활동 {mine.length}/{t.tasks[id].length}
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
    [size, font] = state(19);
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
          info("✓ 서버 저장 완료");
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
  if (c.stage !== 1 || existing?.submitted)
    return <p>글쓰기가 끝났어요. 작가실로 돌아가세요.</p>;
  return (
    <form
      className="writer stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          !sending &&
          confirm(
            "제출한 뒤에는 선생님이 돌려주셔야 수정할 수 있어요. 제출할까요?",
          )
        ) {
          wait(true);
          await sync("submit", v);
          wait(false);
        }
      }}
    >
      <div className="between">
        <h2>{c.name}</h2>
        <Timer c={c} />
      </div>
      {!focus && (
        <section className="panel stack">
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
              onChange={(e) =>
                patch({ prompt: e.target.value, extraPrompt: "" })
              }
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
              {metrics.chars} / {c.words}자　·　{metrics.lines} / {c.sentences}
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
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    wait(true);
                    try {
                      const result = await request("upload", {
                        code: r.code,
                        cid: c.id,
                        photo: await jpeg(file),
                      });
                      patch({ picture: result.picture });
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
                <Photo picture={v.picture} />
                <button type="button" onClick={() => patch({ picture: "" })}>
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
          <p>
            누구에게 어떤 사건이 일어났나요? 가장 힘든 순간은 언제였나요? 어떻게
            해결했나요? 처음과 마지막에 달라진 점은 무엇인가요?
          </p>
        </details>
      </div>
      <div className="between sticky">
        <small>{status}</small>
        <div className="row">
          <button type="button" onClick={() => sync("draft", v)}>
            임시 저장
          </button>
          <button className="primary" disabled={sending}>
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
  const [marks, setMarks] = state<number[]>(old?.marks || rows.map(() => -1)),
    [note, write] = state(old?.note || ""),
    [busy, wait] = state(false);
  const start = useRef(Date.now());
  return (
    <div className="split">
      <section className="paper">
        <small>
          {numberOf(w)} {w.pen} {w.author === id && " · 자기 평가 (합산 제외)"}
        </small>
        <h2>{w.title}</h2>
        <article>
          {w.body || (!w.picture ? "같은 번호의 종이 작품을 읽어 주세요." : "")}
        </article>
        <Photo picture={w.picture} />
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
          if (marks.includes(-1)) return msg("각 항목의 점수를 골라 주세요.");
          wait(true);
          const done = await send("review", {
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
        {rows.map((row, i) => {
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
        <Field label="한 줄 심사평">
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
        <button className="primary" disabled={busy}>
          심사 완료 · {sum(marks.filter((x) => x >= 0))}점
        </button>
      </form>
    </div>
  );
}
function Reflection() {
  const { c, id, send, msg } = useApp(),
    w = c.works.find((x) => x.author === id)!;
  const [answers, answer] = state(w.reflection || questions.map(() => "")),
    [text, write] = state(w.revision || w.body);
  return (
    <div className="writer stack">
      <div className="banner">
        <div>
          <small>
            {w.pen} 작가님 · {c.name}
          </small>
          <h2>{w.title}</h2>
          <h3>
            {c.ranks[0]?.percent}점　{c.awards[w.id]}
          </h3>
        </div>
        <Trophy size={55} />
      </div>
      <div className="panel">
        <h3>친구와 선생님의 한 줄 평</h3>
        {w.feedback && <div className="hint">마지막 피드백 · {w.feedback}</div>}
        {c.awards[w.id] && (
          <button
            onClick={() =>
              printPages(
                c.name,
                [
                  [
                    "상 장",
                    c.awards[w.id],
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
              {v.by === "teacher" ? "선생님" : "친구"} · {v.note}
            </p>
          ))}
      </div>
      <div className="paper">
        <article>{w.body}</article>
        <Photo picture={w.picture} />
      </div>
      {c.stage === 6 && (
        <section className="panel stack">
          <h2>되돌아보기</h2>
          {c.works
            .filter((x) => c.awards[x.id])
            .map((x) => (
              <details key={x.id}>
                <summary>
                  {c.awards[x.id]} · {x.title}
                </summary>
                <article>{x.body}</article>
                <Photo picture={x.picture} />
              </details>
            ))}
          {questions.map((q, i) => (
            <Field key={i} label={q}>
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
              if (await send("reflect", { answers, text }))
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
      c.awards[w.id] || "",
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
          !v.hidden,
      )
      .map((v) => (v.by === "teacher" ? "선생님" : "친구") + " · " + v.note),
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
                v.marks.length === c.rubric.length &&
                c.works.find((w) => w.id === v.work)?.author !== v.by,
            )
            .map((v) => v.marks[i]);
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
            onClick={() => excel(c.name, [columns, ...rows], c.reviews)}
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
                v.work === w.id && !v.hidden && !v.invalid && v.by !== w.author,
            )
            .map((v) => v.note),
        })),
    );
  const [ids, setIds] = state(all.map((x) => x.id)),
    [title, name] = state(r.name + " 우리들의 이야기"),
    [pre, write] = state("우리 반 작가들의 소중한 이야기를 모았습니다."),
    [size, resize] = state("A4"),
    [skin, tint] = state("밤하늘"),
    [real, toggle] = state(false),
    [notes, note] = state(false);
  const chosen = all.filter((w) => ids.includes(w.id));
  const author = (w: Work) =>
    real ? r.roster.find((s) => s.id === w.author)?.name || w.pen : w.pen;
  const pages = [
    [title, r.name],
    ["여는 글", pre],
    [
      "차례",
      ...chosen.map((w, i) => i + 1 + ". " + w.title + "　" + author(w)),
    ],
    ...chosen.map((w) => [
      w.title,
      w.contest + "　" + author(w),
      w.revision || w.body,
      ...(notes ? ["한 줄 평", ...w.notes] : []),
    ]),
  ];
  return (
    <div className="split">
      <section className="panel stack">
        <h2>학급 작품집</h2>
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
          시상식을 공개한 작품만 선택할 수 있어요. 그림과 사진도 함께 실립니다.
        </p>
        <button
          onClick={() =>
            setIds(
              Array.from(
                new Set(
                  all.map((w) => all.find((x) => x.author === w.author)!.id),
                ),
              ),
            )
          }
        >
          작가마다 한 편씩 고르기
        </button>
        {all.map((w) => (
          <label key={w.id}>
            <input
              type="checkbox"
              checked={ids.includes(w.id)}
              onChange={() =>
                setIds(
                  ids.includes(w.id)
                    ? ids.filter((x) => x !== w.id)
                    : ids.concat(w.id),
                )
              }
            />
            {w.title} · {w.pen}
          </label>
        ))}
      </section>
      <section className="stack">
        <div className={"cover cover" + skin}>
          <Feather size={55} />
          <h2>{title}</h2>
          {r.name}
        </div>
        <button
          className="primary"
          disabled={!ids.length}
          onClick={async () => {
            try {
              const images = await Promise.all(
                chosen.map(async (w) =>
                  w.picture
                    ? (
                        await request("photo", {
                          picture: w.picture,
                          code: r.code,
                        })
                      ).photo
                    : "",
                ),
              );
              printPages(title, pages, "book", size, skin, [
                "",
                "",
                "",
                ...images,
              ]);
            } catch {
              msg("사진 불러오기를 다시 시도하세요.");
            }
          }}
        >
          작품집 PDF · 인쇄
        </button>
        <button
          disabled={!ids.length}
          onClick={async () => {
            try {
              const images = await Promise.all(
                chosen.map(async (w) =>
                  w.picture
                    ? (
                        await request("photo", {
                          picture: w.picture,
                          code: r.code,
                        })
                      ).photo
                    : "",
                ),
              );
              await hwpx(title, pages, ["", "", "", ...images], size);
            } catch {
              msg("작품집을 만들지 못했어요. 사진과 네트워크를 확인하세요.");
            }
          }}
        >
          작품집 HWPX
        </button>
      </section>
    </div>
  );
}
