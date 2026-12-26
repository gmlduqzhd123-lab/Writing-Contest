"use client";
import { askFirst, askText, inform } from "./dialogs";
import { useState, useEffect, useRef } from "react";
import { fairness, closing, remainingSteps } from "../lib/round4";
import {
  grade,
  judging,
  stages,
  timeLeft,
  timeText,
  units,
  allNotes,
  allowedReview,
  friendly,
  pending,
  type Room,
  type Work,
  type Contest,
} from "../lib/model";
import { printPages, download } from "./output";
type Panel = {
  r: Room;
  c: Contest;
  send: (action: string, opts?: any) => Promise<any>;
};
export function FairPanel({ c, send }: Panel) {
  const { rows, mixed } = fairness(c),
    [value, put] = useState(c.fixedPeer ?? 70);
  if (!rows.length) return null;
  return (
    <details className="panel" open={mixed}>
      <summary>
        점수 계산과 공정성 점검 {mixed ? "· 심사 인원 차이 확인 필요" : ""}
      </summary>
      <div className="stack">
        {mixed && (
          <p role="alert">
            심사 인원에 따라 반영 비율이 달라집니다. 고정 비율 환산을
            권장합니다.
          </p>
        )}
        {c.method === "원본 합산" && c.judging !== judging[1] && (
          <div className="row">
            <strong>
              {c.fixedPeer === undefined
                ? "원본 점수 합산 중"
                : "친구 " + c.fixedPeer + "% 고정"}
            </strong>
            {c.stage === 3 && (
              <>
                <label>
                  친구 비중 {value}%{" "}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={value}
                    onChange={(e) => put(+e.target.value)}
                  />
                </label>
                <button onClick={() => send("weights", { value })}>
                  고정 비율 적용
                </button>
                {c.fixedPeer !== undefined && (
                  <button onClick={() => send("weights", { value: null })}>
                    원본 합산 복귀
                  </button>
                )}
              </>
            )}
          </div>
        )}
        <small>
          친구 평균과 교사 점수를 각각 100점으로 환산합니다. 원본 합산에서는
          심사자별 만점 비중을 씁니다. 가산점은 별도로 더합니다.
        </small>
        {rows.map((x) => (
          <div className="item" key={x.work}>
            <b>
              {x.w.title} · 친구 {x.received}명{" "}
              {x.missing ? "· 미완료 " + x.missing + "건" : ""}
            </b>
            <p>
              친구 {x.peer}점 × {x.peerWeight}% ＋ 교사 {x.teacher}점 ×{" "}
              {+(100 - x.peerWeight).toFixed(2)}% · 가산 {x.bonusPoints || 0}점
              · {x.total}/{x.possible} → {x.percent}점
            </p>
          </div>
        ))}
      </div>
    </details>
  );
}

export function FinishPanel({
  r,
  c,
  send,
  go,
  jump,
}: Panel & { go: any; jump: any }) {
  const q = closing(r, c),
    name = (x: any) => x.name || r.roster.find((s) => s.id === x.author)?.name;
  const items: [string, any[], string][] = [
    ["미제출", q.missing, ".live"],
    ["미완료 심사", q.reviews, ".missingList"],
    ["미승인", q.pending, ".audit"],
    ["신고", q.reports, ".audit"],
    ["도움 요청", q.hands, ".live"],
    ["고쳐쓰기", q.need, ".finishList"],
    ["미검수", q.proofs, "book"],
    ["저장 중", q.waiting, ".live"],
  ];
  return (
    <section className="panel stack">
      <h3>수업 종료 전 확인</h3>
      <div className="row">
        {items.map(([label, arr, target]) => (
          <button
            key={label}
            disabled={!arr.length}
            className={arr.length ? "soft" : ""}
            onClick={() => (target === "book" ? go("book") : jump(target))}
          >
            {label} {arr.length}
          </button>
        ))}
      </div>
      <small>
        미승인·신고·미완료 심사·손들기와 필수 활동을 먼저 처리하세요.
        미제출·미검수는 보관 후에도 확인할 수 있습니다.
      </small>
      {q.waiting.length > 0 && (
        <b>저장 확인 필요 · {q.waiting.map(name).join(", ")}</b>
      )}
      <details className="finishList">
        <summary>학생별 확인 및 재작성 요청</summary>
        {q.need.map((w) => (
          <div key={w.id} className="item stack">
            <b>
              {name(w)} · {w.title}
            </b>
            <span>{w.returnNote || remainingSteps(c, w).join(" · ")}</span>
            {c.stage === 6 && (
              <div className="row">
                {[false, true].map((waive) => (
                  <button
                    key={String(waive)}
                    onClick={async () => {
                      const reason = await askText(
                        waive ? "예외 완료 사유" : "학생에게 보낼 재작성 요청",
                      );
                      if (reason)
                        send("followUp", { work: w.id, reason, waive });
                    }}
                  >
                    {waive ? "예외 완료" : "재작성 요청"}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {c.works
          .filter((w) => w.waived)
          .map((w) => (
            <p key={w.id}>
              {name(w)} · 예외 완료 · {w.waived}
            </p>
          ))}
      </details>
      <button
        onClick={async () => {
          if (
            !q.waiting.length ||
            (await askFirst(
              "저장이 끝났는지 확인하셨나요? 미전송 원고가 남을 수 있습니다.",
            ))
          )
            send("storeContest", { confirmSaving: !!q.waiting.length });
        }}
      >
        대회 별도 보관
      </button>
    </section>
  );
}
export function ClassControls({ c, send }: Pick<Panel, "c" | "send">) {
  return (
    <>
      {!c.suspended && (
        <button
          onClick={async () => {
            const explanation = await askText("학생 화면에 띄울 설명");
            if (explanation) send("suspend", { explanation });
          }}
        >
          설명 시간
        </button>
      )}
      {c.stage === 1 && (
        <button
          disabled={c.suspended}
          onClick={async () => {
            if (
              c.closeAt ||
              (await askFirst(
                "15초 후 글쓰기를 잠급니다. 마감 전에 원고를 저장하고 제출하도록 안내하세요.",
              ))
            )
              send("closeWriting", { reopen: !!c.closeAt });
          }}
        >
          {c.closeAt ? "마감 해제" : "글쓰기 마감"}
        </button>
      )}
    </>
  );
}
export function Deadline({ c, guard }: { c: Contest; guard?: any }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!c.closeAt || c.suspended) return;
    void guard?.current?.();
    let last = false;
    const id = setInterval(() => {
      tick(Date.now());
      if (!last && c.closeAt! - Date.now() < 1800) {
        last = true;
        void guard?.current?.();
      }
      if (c.closeAt! <= Date.now()) clearInterval(id);
    }, 350);
    return () => clearInterval(id);
  }, [c.closeAt, c.suspended]);
  if (!c.closeAt) return null;
  const n = Math.ceil(
    (c.closeAt - (c.suspended ? c.suspendedAt || now : now)) / 1000,
  );
  return (
    <div className="notice4" role="status">
      {n > 0
        ? "마감까지 " + n + "초 · 지금 저장하고 제출하세요."
        : "글쓰기가 마감됐어요. 추가 제출이 필요하면 손을 들어 주세요."}
    </div>
  );
}

import { maximum } from "../lib/model";
export function ReaderStats({ c, r }: Pick<Panel, "c" | "r">) {
  const list = allNotes(c).filter(
    (v) =>
      v.marks.length &&
      !v.invalid &&
      v.by !== "teacher" &&
      c.works.find((w) => w.id === v.work)?.author !== v.by,
  );
  return (
    <details>
      <summary>심사자별 점수 경향</summary>
      <small>
        같은 작품·같은 회차의 다른 심사자 평균과 비교합니다. 3편 이상에서 15점
        이상 차이가 나면 살펴보세요. 점수에는 영향을 주지 않습니다.
      </small>
      {r.roster.map((s, i) => {
        const delta = list
          .filter((v) => v.by === s.id)
          .flatMap((v) => {
            const a = list.filter(
              (x) =>
                x.by !== s.id &&
                x.work === v.work &&
                x.roundLabel === v.roundLabel,
            );
            return a.length
              ? [
                  (100 *
                    (v.points -
                      a.reduce((n, x) => n + x.points, 0) / a.length)) /
                    Math.max(1, maximum(c)),
                ]
              : [];
          });
        if (!delta.length) return null;
        const d = Math.round(delta.reduce((a, b) => a + b) / delta.length);
        return (
          <p key={s.id}>
            {i + 1}번 · 비교 {delta.length}편 · 평균 대비 {d > 0 ? "+" : ""}
            {d}점{" "}
            {delta.length < 3
              ? "표본 부족"
              : d >= 15
                ? "후한 편"
                : d <= -15
                  ? "엄격한 편"
                  : ""}
          </p>
        );
      })}
    </details>
  );
}
export function Marked({ w }: { w: Work }) {
  const notes = w.corrections || [],
    points = Array.from(
      new Set([
        0,
        w.body.length,
        ...notes.flatMap((x) => [x.start, x.start + x.quote.length]),
      ]),
    ).sort((a, b) => a - b);
  return (
    <article>
      {points.slice(1).map((end, i) => {
        const start = points[i],
          v = notes.find(
            (x) => start >= x.start && start < x.start + x.quote.length,
          ),
          str = w.body.slice(start, end);
        return v ? (
          <mark
            title={v.kind + " · " + v.note}
            key={start}
            style={{
              background:
                (
                  { 맞춤법: "#ffd9c6", 표현: "#bdeee9", 구성: "#d5dbff" } as any
                )[v.kind] || "#fff2b3",
            }}
          >
            {str}
          </mark>
        ) : (
          str
        );
      })}
    </article>
  );
}
export function ChangeText({ a, b }: { a: string; b: string }) {
  let i = 0,
    j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (
    j < Math.min(a.length, b.length) - i &&
    a[a.length - 1 - j] === b[b.length - 1 - j]
  )
    j++;
  return a === b ? (
    <small>아직 바뀐 부분이 없어요.</small>
  ) : (
    <article>
      바꾼 범위
      <br />
      {a.slice(0, i)}
      <del>{a.slice(i, a.length - j)}</del>
      <ins>{b.slice(i, b.length - j)}</ins>
      {b.slice(b.length - j)}
    </article>
  );
}
