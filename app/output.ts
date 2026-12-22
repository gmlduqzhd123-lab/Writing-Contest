import type { Review } from "../lib/model";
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
) {
  const Excel = (await import("exceljs/dist/exceljs.min.js")).default;
  const book = new Excel.Workbook();
  for (const [i, data] of [
    rows,
    [
      ["작품 번호", "점수", "한 줄 심사평", "검토 표시", "점수 반영"],
      ...reviews.map((v) => [
        v.work.slice(-5),
        v.points,
        v.note,
        v.flag,
        v.invalid ? "제외" : "반영",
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
export async function hwpx(title: string, pages: string[][]) {
  const zip = (await import("jszip")).default;
  const z = await zip.loadAsync(
    await (await fetch("/paper.hwpx")).arrayBuffer(),
  );
  const key = "Contents/section0.xml",
    xml = await z.file(key)!.async("string");
  let n = 1;
  const block = pages
    .map((lines, i) =>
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
        .join(""),
    )
    .join("");
  z.file(key, xml.replace("</hs:sec>", block + "</hs:sec>"));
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
    theme === "밤하늘" ? "#1e3157" : theme === "들판" ? "#156555" : "#ae4737";
  box.innerHTML =
    "<style>@page{size:" +
    size +
    ";margin:15mm;@bottom-center{content:counter(page)}} @media print{body>*:not(#output),#printMenu{display:none!important} #output{position:static!important;padding:0!important;overflow:visible!important}#output section{margin:0!important;box-shadow:none!important;padding:6mm!important;max-width:none!important}}#output{position:fixed;inset:0;background:#f3f0eb;z-index:300;overflow:auto;padding:16px;color:#1c2c49}#printMenu{position:sticky;top:0;text-align:center;background:white;padding:10px}#output section{background:white;margin:20px auto;padding:10%;max-width:800px;white-space:pre-wrap;overflow-wrap:anywhere;break-after:page;line-height:1.85}#output section:last-child{break-after:auto}#output section.cert,#output section.book:first-of-type{border:5px double " +
    color +
    ";text-align:center;min-height:150mm;display:flex;flex-direction:column;justify-content:center}#output h2{color:" +
    color +
    ';font-size:24pt}#output section.cards{display:block;break-inside:avoid;break-after:auto;padding:16px;border:1px dashed gray}#output section.cards h2{font-size:14pt}#output img{max-width:96%;max-height:130mm}</style><div id="printMenu"><button class="primary">인쇄 · PDF 저장</button> <button>닫기</button></div>' +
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
