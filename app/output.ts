import type { Review, Contest } from "../lib/model";
export function download(name: string, data: any) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name.replace(/[\\/:*?"<>|]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export async function excel(
  name: string,
  rows: (string | number)[][],
  reviews: Review[],
  c: Contest,
) {
  const Excel = (await import("exceljs/dist/exceljs.min.js")).default;
  const book = new Excel.Workbook();
  for (const [i, data] of [
    rows,
    [
      [
        "작품 번호",
        "점수",
        "한 줄 심사평",
        "검토 표시",
        "점수 반영",
        "구분",
        "인용문",
        "개선 의견",
        "심사 단계",
      ],
      ...reviews.map((v) => [
        v.work.slice(-5),
        v.points,
        v.note,
        v.flag,
        v.invalid ||
        v.by === c.works.find((w) => w.id === v.work)?.author ||
        (v.by === "teacher"
          ? v.roundLabel === "예선"
            ? (c.qualWeight ?? 100) === 100
            : c.judging === "전원 심사" ||
              (c.weight === 100 &&
                c.method !== "원본 합산" &&
                c.judging !== "교사 단독 심사" &&
                !c.works.find((w) => w.id === v.work)?.teacherOnly)
          : c.format === "감상 중심" ||
            (v.roundLabel === "예선" && c.qualWeight === 0) ||
            c.judging === "교사 단독 심사" ||
            (v.roundLabel !== "예선" &&
              c.weight === 0 &&
              c.judging !== "전원 심사" &&
              c.method !== "원본 합산"))
          ? "제외"
          : "반영",
        v.by === "teacher"
          ? "교사"
          : v.by === c.works.find((w) => w.id === v.work)?.author
            ? "자기"
            : "친구",
        v.quote || "",
        v.improve || "",
        v.roundLabel || "본심",
      ]),
    ],
  ].entries()) {
    const s = book.addWorksheet(i ? "심사평" : "결과", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    s.addRows(data);
    s.columns.forEach((col, j) => {
      col.width = i && j === 2 ? 65 : !i && j === 3 ? 40 : 18;
      col.alignment = { wrapText: true, vertical: "middle" };
    });
    const h = s.getRow(1);
    h.font = { bold: true, color: { argb: "FFFFFFFF" } };
    h.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF23365D" },
    };
    h.height = 26;
  }
  download(name + ".xlsx", await book.xlsx.writeBuffer());
}
export async function readNames(file: File) {
  if (file.name.endsWith(".csv"))
    return (await file.text())
      .split(/\r?\n/)
      .map((x) => x.split(",")[0].trim())
      .filter(Boolean)
      .slice(0, 50);
  const Excel = (await import("exceljs/dist/exceljs.min.js")).default,
    book = new Excel.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const names: string[] = [];
  book.worksheets[0].eachRow((r) => {
    if (r.getCell(1).text) names.push(r.getCell(1).text);
  });
  return names.slice(0, 50);
}
function esc(s: string) {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
export async function hwpx(
  title: string,
  pages: string[][],
  images: string[] = [],
  format = "A4",
  binding = 0,
) {
  const zip = (await import("jszip")).default;
  const z = await zip.loadAsync(
    await (await fetch("/paper.hwpx")).arrayBuffer(),
  );
  const key = "Contents/section0.xml",
    xml = await z.file(key)!.async("string");
  let n = 1;
  const shapes: string[] = Array(pages.length).fill("");
  const [pw, ph] =
    format === "B5"
      ? [51591, 72850]
      : format === "A5"
        ? [41953, 59528]
        : [59528, 84186];
  if (images.some(Boolean)) {
    const shape = await (await fetch("/picture.xml")).text();
    let items = "";
    for (const [i, url] of images.entries()) {
      if (!url) continue;
      const im = new Image();
      im.src = url;
      await im.decode();
      const ratio = Math.min(
        (pw - 18000) / im.naturalWidth,
        Math.min(19000, ph - 32500) / im.naturalHeight,
      );
      const pic = shape
        .replaceAll("34016", String(Math.round(im.naturalWidth * ratio)))
        .replaceAll("17008", String(Math.round(im.naturalHeight * ratio)))
        .replace("1280164872", String(1280164872 + i))
        .replace("206423049", String(206423049 + i))
        .replace("image1", "art" + i);
      shapes[i] =
        '<hp:p id="' +
        (50000 + i) +
        '" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="0">' +
        pic +
        "<hp:t/></hp:run></hp:p>";
      z.file("BinData/art" + i + ".jpg", url.split(",")[1], {
        base64: true,
        createFolders: false,
      });
      items +=
        '<opf:item id="art' +
        i +
        '" href="BinData/art' +
        i +
        '.jpg" media-type="image/jpg" isEmbeded="1"/>';
    }
    const manifest = "Contents/content.hpf";
    z.file(
      manifest,
      (await z.file(manifest)!.async("string")).replace(
        "</opf:manifest>",
        items + "</opf:manifest>",
      ),
    );
  }
  const block = pages
    .map(
      (lines, i) =>
        lines
          .flatMap((x) => x.split("\n"))
          .map(
            (text, j) =>
              '<hp:p id="' +
              ++n +
              '" paraPrIDRef="0" styleIDRef="0" pageBreak="' +
              (i > 0 && !j ? 1 : 0) +
              '" columnBreak="0" merged="0"><hp:run charPrIDRef="0"><hp:t>' +
              esc(text) +
              "</hp:t></hp:run></hp:p>",
          )
          .join("") + shapes[i],
    )
    .join("");
  z.file(
    key,
    xml
      .replace(
        'width="59528" height="84186"',
        'width="' + pw + '" height="' + ph + '"',
      )
      .replace(/gutter="\d+"/, 'gutter="' + Math.round(binding * 283.46) + '"')
      .replace(
        'gutterType="LEFT_ONLY"',
        binding ? 'gutterType="LEFT_RIGHT"' : 'gutterType="LEFT_ONLY"',
      )
      .replace("</hs:sec>", block + "</hs:sec>"),
  );
  z.file("Preview/PrvText.txt", pages.flat().join("\n").slice(0, 1500));
  download(
    title + ".hwpx",
    await z.generateAsync({ type: "blob", compression: "STORE" }),
  );
}
export function printPages(
  title: string,
  pages: string[][],
  kind = "",
  size = "A4",
  theme = "밤하늘",
  images: string[] = [],
  binding = 0,
) {
  document.querySelector("#output")?.remove();
  const box = document.createElement("div");
  box.id = "output";
  document.body.appendChild(box);
  const cancel = () => {
    box.remove();
    document.title = before;
  };
  const before = document.title;
  document.title = title;
  const color =
    theme === "밤하늘"
      ? "#1e3157"
      : theme === "들판"
        ? "#156555"
        : theme === "포도"
          ? "#654386"
          : theme === "바다"
            ? "#125572"
            : "#ae4737";
  box.innerHTML =
    "<style>@page{size:" +
    size +
    ";margin:15mm;@bottom-center{content:counter(page)}} @page:left{margin-right:" +
    (15 + binding) +
    "mm}@page:right{margin-left:" +
    (15 + binding) +
    "mm} @media print{#output section.book{font-size:10.5pt;line-height:1.55}#output section.book h2{font-size:17pt;margin-bottom:3mm}#output section.book img{max-height:68mm;max-width:96%;object-fit:contain}#output section.book:first-of-type{min-height:120mm}#output section.book:not(:first-of-type) h2{border-bottom:2px solid " +
    color +
    "} body>*:not(#output),#printMenu{display:none!important} #output{position:static!important;padding:0!important;overflow:visible!important}#output section{margin:0!important;box-shadow:none!important;padding:6mm!important;max-width:none!important}}#output{position:fixed;inset:0;background:#f3f0eb;z-index:300;overflow:auto;padding:16px;color:#1c2c49}#printMenu{position:sticky;top:0;text-align:center;background:white;padding:10px}#output section{background:white;margin:20px auto;padding:10%;max-width:800px;white-space:pre-wrap;overflow-wrap:anywhere;break-after:page;line-height:1.85}#output section:last-child{break-after:auto}#output section.cert,#output section.book:first-of-type{border:5px double " +
    color +
    ";text-align:center;min-height:150mm;display:flex;flex-direction:column;justify-content:center}#output h2{color:" +
    color +
    ';font-size:24pt}#output section.manuscriptSheet img,#output section.ruledSheet img{height:24mm;float:right}#output section.manuscriptSheet h2,#output section.ruledSheet h2{font-size:15pt;margin:0 0 4mm}#output section.manuscriptSheet div:empty{height:7.5mm;width:150mm;max-width:100%;margin-top:1mm;border:1px solid #8290a6;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 1px),#8290a6 calc(5% - 1px) 5%);print-color-adjust:exact}#output section.ruledSheet div:empty{height:8.5mm;border-bottom:1px solid #8290a6}#output section.cards{display:block;break-inside:avoid;break-after:auto;padding:16px;border:1px dashed gray}#output section.cards img{width:24mm;height:24mm}#output section.cards h2{font-size:14pt}#output img{max-width:96%;max-height:130mm}</style><div id="printMenu"><button class="primary">인쇄 · PDF 저장</button> <button>닫기</button></div>' +
    pages
      .map(
        (lines, i) =>
          '<section class="' +
          kind +
          '"><h2>' +
          esc(lines[0]) +
          "</h2>" +
          lines
            .slice(1)
            .map((line) => "<div>" + esc(line) + "</div>")
            .join("") +
          (images[i] ? '<img src="' + esc(images[i]) + '"/>' : "") +
          "</section>",
      )
      .join("");
  const btn = box.querySelectorAll("button");
  btn[0].onclick = () => window.print();
  btn[1].onclick = cancel;
}
