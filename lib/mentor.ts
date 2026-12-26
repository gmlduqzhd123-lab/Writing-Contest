import { bandOf, mission, vocabulary } from "./classwork";
// Character n-gram nearest neighbour retrieval. Training examples contain no classroom data.
const examples = [
  [
    "바람이 불어 나뭇잎이 바스락거렸다",
    "햇빛에 반짝이는 유리창을 봤다",
    "달콤한 향기가 코끝을 스쳤다",
    "소리가 들렸다",
    "하늘에서 눈이 내렸다",
  ],
  [
    "나는 그때 마음이 따뜻해졌다",
    "정말 기뻤다",
    "너무 속상하고 슬펐다",
    "마음이 두근거리고 설렜다",
    "친구에게 고마웠다",
    "나는 무척 신이 났다",
  ],
  [
    "우리는 이렇게 해야 한다고 생각한다",
    "가장 좋은 방법이라고 생각합니다",
    "바꾸는 것이 좋겠습니다",
    "나는 이 의견에 찬성한다",
    "우리에게 꼭 필요하다",
  ],
  [
    "왜냐하면 시간이 부족하기 때문이다",
    "예를 들어 우리 반의 경우를 살펴보자",
    "조사 결과에 따르면",
    "그 이유는 다음과 같다",
    "그래서 이런 결과가 나왔다",
  ],
  [
    "먼저 재료를 준비한다",
    "다음으로 뚜껑을 연다",
    "그 뒤에 물을 붓는다",
    "마지막으로 관찰한 결과를 적는다",
    "첫째 둘째 셋째",
  ],
];
function vector(x: string) {
  const chars = Array.from(x.replace(/[^가-힣0-9]/g, ""));
  const v = new Set<string>();
  for (let i = 0; i < chars.length; i++)
    for (const n of [2, 3])
      if (i + n <= chars.length) v.add(chars.slice(i, i + n).join(""));
  return v;
}
const train = examples.flatMap((group, id) =>
  group.map((x) => ({ id, v: vector(x) })),
);
export function extract(text: string) {
  let best = { id: -1, quote: "", score: 0 };
  for (const line of text
    .split(/[.?!。！？\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 120)) {
    const features = vector(line.slice(0, 160));
    if (!best.quote) best.quote = line;
    for (const row of train) {
      let dot = 0;
      for (const k of row.v) if (features.has(k)) dot++;
      const score = dot / Math.sqrt(Math.max(1, features.size * row.v.size));
      if (score > best.score)
        best = { id: score > 0.23 ? row.id : -1, quote: line, score };
    }
  }
  return {
    ...best,
    quote: best.quote.slice(0, 65) + (best.quote.length > 65 ? "…" : ""),
  };
}
const cues = [
  [
    "가장 눈에 띈 것은 무엇이었나요?",
    "어떤 소리나 냄새가 함께 떠오르나요?",
    "이 장면 앞뒤에는 무슨 일이 있었나요?",
    "읽는 친구도 같은 장면을 그릴 수 있을까요?",
    "더 정확한 움직임을 나타낼 낱말은 무엇일까요?",
  ],
  [
    "어느 순간에 그런 마음이 들었나요?",
    "그 마음이 얼굴이나 몸에 어떻게 나타났나요?",
    "처음과 끝에서 마음이 어떻게 달라졌나요?",
    "친구가 그 마음을 이해하려면 어떤 일이 더 필요할까요?",
    "느낌을 되풀이한 곳을 행동으로 나타낼 수 있을까요?",
  ],
  [
    "어떤 점을 바꾸고 싶나요?",
    "그렇게 생각하게 된 실제 일은 무엇인가요?",
    "주장 바로 뒤에 어울리는 이유는 무엇인가요?",
    "다르게 생각하는 친구는 무엇을 물어볼까요?",
    "근거가 내 주장을 정말 뒷받침하는지 어디에서 확인할 수 있나요?",
  ],
  [
    "이유를 한 가지 더 떠올릴 수 있나요?",
    "실제로 겪은 일이나 확인한 자료가 있나요?",
    "이 근거는 앞의 어떤 생각과 이어지나요?",
    "읽는 사람이 자료를 직접 확인하려면 무엇이 필요할까요?",
    "사실과 내 생각이 섞인 부분은 어디인가요?",
  ],
  [
    "제일 먼저 무엇을 해야 하나요?",
    "빠진 준비물은 없나요?",
    "순서를 바꾸면 이해하기 힘든 부분은 어디인가요?",
    "처음 해 보는 친구라면 어디서 막힐까요?",
    "두 단계가 섞인 문장을 나눌 수 있을까요?",
  ],
];
export function mentor(
  c: any,
  text: string,
  grade: string,
  level: number,
  tone = "따뜻하게",
  before = "",
) {
  const x = extract(text),
    v = vocabulary(text),
    band = bandOf(grade);
  const group = x.id >= 0 ? x.id : c.kind === 7 ? 2 : c.kind === 1 ? 4 : 0;
  const n = Math.max(0, Math.min(4, level - 1));
  const missed = mission(c, text).find((y) => !y.manual && !y.ok);
  const question = !x.quote
    ? c.kind === 7
      ? "지금 바꾸고 싶은 것은 무엇인가요?"
      : c.kind === 1
        ? "친구에게 무엇을 알려 주고 싶나요?"
        : "가장 먼저 떠오르는 장면은 무엇인가요?"
    : missed && level > 2
      ? "‘" + missed.name + "’ 조건을 어느 부분에서 살릴 수 있을까요?"
      : level === 5 && v.pairs.length
        ? "‘" + v.pairs[0][0] + "’이 반복되는 부분을 어떻게 다듬을까요?"
        : cues[group][n];
  const tip = cues[c.kind === 7 ? 2 : c.kind === 1 ? 4 : group][band + 1];
  const praise =
    [
      "장면을 떠올리게 하는 표현",
      "마음이 드러나는 말",
      "자기 생각을 전하는 말",
      "이유를 설명하는 표현",
      "순서를 알려 주는 말",
    ][x.id] || "기억에 남는 표현";
  const intro =
    tone === "간결하게"
      ? "눈에 띈 부분"
      : tone === "질문 중심"
        ? "함께 읽고 싶은 부분"
        : "선생님이 한 번 더 읽은 부분";
  const change = before
    ? "초고에서 " +
      (v.types - vocabulary(before).types > 0
        ? "다양한 어절을 더 사용했어요. "
        : "표현을 고쳐 쓴 부분을 확인했어요. ")
    : "";
  const goal =
    c.guide?.target && band ? "‘" + c.guide.target + "’ 목표를 생각하며 " : "";
  const draft = x.quote
    ? change +
      intro +
      "은 “" +
      x.quote +
      "”입니다. " +
      (tone === "따뜻하게" ? praise + "을 잘 살렸어요. " : "") +
      goal +
      (band ? "다시 읽어 볼까요? " : "") +
      tip +
      (tone === "질문 중심" && tip !== question ? " " + question : "")
    : "";
  return { draft: draft.slice(0, 490), question, quote: x.quote };
}
