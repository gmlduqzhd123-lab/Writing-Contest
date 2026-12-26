import type { Contest, Work, Options } from "./model";
export type Source = {
  id: string;
  name: string;
  type: "image/jpeg" | "application/pdf";
};
export type Guide = {
  subject?: string;
  standard?: string;
  unit?: string;
  difficulty?: string;
  maximum?: number;
  paragraphs?: number;
  words?: string;
  avoid?: string;
  dialogue?: boolean;
  checks?: string;
  reading?: string;
  link?: string;
  media?: Source[];
  score?: "공개" | "수정 후" | "교사만";
  coach?: number;
  target?: string;
  tone?: string;
  descriptors?: string[];
};
export type Journal = {
  key: string;
  date: string;
  genre: string;
  title: string;
  body: string;
  revision: number;
  at: number;
  shared: boolean;
  reply?: string;
};
export type Shelf = {
  title: string;
  subtitle: string;
  theme: number;
  order: string[];
};
export type Comment = {
  id: string;
  by: string;
  work: string;
  text: string;
  approved: boolean;
  at: number;
};
export const genres = [
  "매일 글쓰기",
  "주말 이야기",
  "독서록",
  "감사 일기",
  "학습 일지",
  "자유 글쓰기",
];
export const seeds = [
  "오늘 처음 알게 된 사실이 있나요?",
  "주말의 한 장면을 오감으로 표현해 보세요.",
  "인물에게 딱 한 가지 질문을 할 수 있다면?",
  "고마웠던 순간과 그 이유를 적어 보세요.",
  "오늘 배운 것을 결석한 친구에게 알려 주세요.",
  "지금 머릿속에 가장 많이 떠오르는 생각은?",
];
export const subjects = [
  "국어",
  "사회",
  "과학",
  "도덕",
  "체육",
  "미술",
  "창체",
];
// Writing outcomes are paraphrased. Unit titles and tasks are original classroom suggestions.
const topics = [
  [
    "국어",
    "소중한 기억",
    "지금도 소리가 들리는 듯한 하루",
    "주인공의 마음이 변한 순간",
    "경험에서 알게 된 나의 모습",
  ],
  [
    "사회",
    "살기 좋은 마을",
    "학교에 오는 길의 안전한 곳",
    "우리 동네에 가장 필요한 공간",
    "어린이를 위한 마을 예산 제안",
  ],
  [
    "과학",
    "생활 속 탐구",
    "물에 띄워 본 물건",
    "얼음이 녹는 과정을 관찰한 기록",
    "열을 천천히 전달하는 재료의 쓰임",
  ],
  [
    "도덕",
    "배려와 존중",
    "기분을 따뜻하게 해 준 말",
    "놀림을 멈추게 한 한마디",
    "다른 의견을 존중하는 학급 약속",
  ],
  [
    "체육",
    "협동과 전략",
    "친구와 함께 움직인 즐거움",
    "공을 주고받는 연습 과정과 변화",
    "우리 팀의 경기 전략과 개선 근거",
  ],
  [
    "미술",
    "감상과 표현",
    "내 그림의 색깔과 마음",
    "그림 속 인물에게 전하는 편지",
    "같은 풍경을 다르게 표현한 두 작품",
  ],
  [
    "창체",
    "함께 살아가기",
    "우리 반에서 도와준 일",
    "기억에 남는 체험 활동을 소개하는 글",
    "학교 축제를 더 즐겁게 만들 제안",
  ],
  [
    "국어",
    "생활 속 설명",
    "내가 아끼는 물건",
    "놀이 방법을 알려 주는 글",
    "새로 온 친구를 위한 우리 학교 안내서",
  ],
  [
    "국어",
    "생각과 근거",
    "내가 좋아하는 쉬는 시간",
    "우리 반 자리 바꾸기 방법",
    "학교에서 일회용품을 줄이기 위한 제안",
  ],
  [
    "국어",
    "독서와 감상",
    "책을 읽고 떠오른 내 경험",
    "이야기 속 인물에게 전하는 마음",
    "책을 읽기 전과 후에 달라진 생각",
  ],
];
export const bands = ["1~2", "3~4", "5~6"];
export const bandOf = (g: string) =>
  Math.max(0, Math.min(2, Math.floor(((parseInt(g) || 5) - 1) / 2)));
export const syllabus = topics.flatMap(([subject, unit, ...titles], i) =>
  titles.map((title, b) => {
    const code =
      b === 0
        ? [7, 8].includes(i)
          ? "2국03-02"
          : "2국03-04"
        : b === 1
          ? [2, 4, 7].includes(i)
            ? "4국03-02"
            : [1, 3, 8].includes(i)
              ? "4국03-03"
              : [5, 9].includes(i)
                ? "4국03-04"
                : "4국03-01"
          : [1, 3, 4, 6, 8].includes(i)
            ? "6국03-02"
            : [2, 5, 7].includes(i)
              ? "6국03-01"
              : "6국03-03";
    const kind =
      code === "6국03-02" || code === "4국03-03"
        ? 7
        : ["4국03-02", "6국03-01"].includes(code)
          ? 1
          : 0;
    const target =
      code === "6국03-02"
        ? "주장을 근거로 뒷받침하고 가져온 자료의 출처 밝히기"
        : code === "4국03-02"
          ? "관찰하거나 실험한 순서와 결과를 정확히 보고하기"
          : kind === 7
            ? "내 생각을 정하고 이유와 구체적인 근거로 뒷받침하기"
            : kind === 1
              ? "순서와 특징을 살려 독자가 이해하도록 설명하기"
              : code === "4국03-04"
                ? "읽는 사람을 떠올리며 내 마음 전하기"
                : code === "4국03-01"
                  ? "중심 문장에 뒷받침 문장을 더하고 다듬기"
                  : code === "2국03-02"
                    ? "내 생각을 한 문장에 분명하게 담기"
                    : "경험한 장면과 그때의 느낌을 연결해 쓰기";
    const prompts = [
      title,
      kind === 7
        ? unit + "에 관해 친구와 나의 의견이 다르다면"
        : kind === 1
          ? unit + "을 처음 접하는 친구를 위한 안내"
          : unit + " 시간에 내가 주인공이 된 순간",
      kind === 7
        ? unit + "을 위해 가장 먼저 바꿀 한 가지"
        : kind === 1
          ? unit + "에서 실수하기 쉬운 점과 해결 방법"
          : unit + "을 떠올리면 생각나는 색과 소리",
      unit + "을 주제로 미래의 나에게 남기는 이야기",
      unit + "과 관련해 친구에게 꼭 알려 주고 싶은 것",
    ];
    return {
      subject,
      unit,
      title,
      band: bands[b],
      standard: code,
      kind,
      target,
      prompts,
    };
  }),
);
export function planSteps(kind: number) {
  return kind === 7
    ? [
        "주장 정하기",
        "이유와 자료 찾기",
        "반대 의견 생각하기",
        "자료 출처와 마무리 점검하기",
      ]
    : kind === 1
      ? [
          "설명할 대상 고르기",
          "중요한 특징 찾기",
          "순서대로 설명하기",
          "친구가 이해할지 읽어 보기",
        ]
      : [
          "장면 떠올리기",
          "기억에 남은 말과 행동 적기",
          "느낌 연결하기",
          "소리 내어 읽고 고쳐 쓰기",
        ];
}
export function makeRubric(kind: number, grade: string, goal: string) {
  const labels =
    kind === 7
      ? ["주장의 명확성", "근거의 구체성", "주장과 근거의 연결"]
      : kind === 1
        ? ["설명 대상의 특징", "절차와 결과", "정보의 정확성"]
        : ["장면의 구체성", "생각과 느낌", "이야기의 흐름"];
  return [
    ...labels,
    bandOf(grade) ? "문단과 표현" : "문장과 낱말",
    goal.trim().slice(0, 28) || "읽는 사람을 위한 퇴고",
  ].map((label) => ({ label, max: 10, teacher: false }));
}
export function rubricHints(label: string) {
  if (/근거|이유/.test(label))
    return [
      "생각만 있고 이유를 찾기 어려워요.",
      "생각과 어울리는 이유를 제시했어요.",
      "사실이나 자료의 출처를 밝혀 주장을 뒷받침했어요.",
    ];
  if (/흐름|문단|절차|순서/.test(label))
    return [
      "어떤 일이 먼저인지 알아보기 어려워요.",
      "일어난 순서에 맞게 내용을 나누었어요.",
      "문단을 나누고 연결하는 말을 알맞게 골랐어요.",
    ];
  if (/느낌|생각|마음/.test(label))
    return [
      "느낀 점을 찾아보기 어려워요.",
      "장면에 어울리는 마음을 나타냈어요.",
      "행동과 대화로 마음이 변한 까닭을 보여 줬어요.",
    ];
  if (/장면|특징|표현/.test(label))
    return [
      "대상을 떠올릴 단서가 부족해요.",
      "특징을 보여 주는 낱말을 골랐어요.",
      "감각 표현이나 예로 모습을 또렷하게 그렸어요.",
    ];
  return [
    "보완할 점 · " + label + "에 해당하는 부분을 찾아보세요.",
    "목표에 맞는 내용을 한 가지 담았어요.",
    "글의 여러 부분에서 목표를 구체적으로 보여 줬어요.",
  ];
}
export function listTerms(s = "") {
  return [
    ...new Set(
      s
        .split(/[,，\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
}
export function lines(s = "") {
  return s
    .split(/\n+/)
    .map((v) => v.trim())
    .filter(Boolean);
}
export function mission(
  o: Pick<Options, "guide" | "words" | "sentences">,
  text: string,
) {
  const g = o.guide || {},
    body = text.trim().normalize(),
    letters = Array.from(body).length;
  const checks: { name: string; ok: boolean; manual?: boolean }[] = [];
  const add = (name: string, ok: boolean, manual = false) =>
    checks.push({ name, ok, manual });
  if (g.paragraphs)
    add(
      "문단 " + lines(body).length + " / " + g.paragraphs + "개",
      lines(body).length >= g.paragraphs,
    );
  if (g.maximum)
    add(
      "현재 " + letters + " / 최대 " + g.maximum + "자",
      letters <= g.maximum,
    );
  for (const word of listTerms(g.words)) {
    const [term, n] = word.split(":");
    const need = Math.min(99, Math.max(1, Number(n) || 1));
    if (term.trim()) {
      const have = body.split(term.trim().normalize()).length - 1;
      add("‘" + term.trim() + "’ " + have + " / " + need + "회", have >= need);
    }
  }
  for (const term of listTerms(g.avoid))
    add("‘" + term + "’ 대신 다른 표현 쓰기", !body.includes(term.normalize()));
  if (g.dialogue)
    add("큰따옴표로 대화 넣기", /["“「『][^"”」』\n]+["”」』]/.test(body));
  for (const name of lines(g.checks)) add(name, false, true);
  return checks;
}
export const revised = (w?: Work) =>
  !!w?.revision?.trim() && w.revision.trim() !== w.body?.trim();
export function reveal(c: Contest, w?: Work) {
  return c.guide?.score === "교사만"
    ? false
    : c.guide?.score === "수정 후"
      ? revised(w)
      : true;
}
export function vocabulary(text: string) {
  const tokens = text.match(/[가-힣A-Za-z0-9]+/g) || [],
    count = new Map<string, number>(),
    pairs = new Map<string, number>();
  const bump = (m: Map<string, number>, x: string) =>
    m.set(x, (m.get(x) || 0) + 1);
  const sentences = text
    .split(/[.!?。！？\n]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const size = [0, 0, 0];
  for (const s of sentences) {
    const terms = s.match(/[가-힣A-Za-z0-9]+/g) || [];
    size[terms.length < 6 ? 0 : terms.length <= 12 ? 1 : 2]++;
    terms.forEach((v, i) => {
      bump(count, v);
      if (i && v !== terms[i - 1]) bump(pairs, terms[i - 1] + " " + v);
    });
  }
  const top = (map: Map<string, number>) =>
    [...map].sort((a, b) => b[1] - a[1]).slice(0, 18);
  return {
    types: count.size,
    total: tokens.length,
    words: top(count),
    pairs: top(pairs).filter((x) => x[1] > 1),
    size,
    connections: tokens.filter((t) =>
      /^(그러나|그래서|그런데|그리고|따라서|왜냐하면|반면|또한|먼저|다음으로|끝으로)$/.test(
        t,
      ),
    ).length,
    sensory: tokens.filter((t) =>
      /향|냄새|소리|빛|따뜻|차갑|촉촉|반짝|보들|새콤|달콤|바삭|까슬|쨍|시원/.test(
        t,
      ),
    ).length,
  };
}
