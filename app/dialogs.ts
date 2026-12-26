// Native dialog handles keyboard focus, Escape, and return to the invoking control.
type Kind = "confirm" | "input" | "notice";
function ask(kind: Kind, message: string, initial = "") {
  return new Promise<string | null>((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "studioDialog";
    const form = document.createElement("form");
    form.method = "dialog";
    const label = document.createElement("h2"),
      text = document.createElement("p");
    const danger =
      /영구|삭제|되돌릴|지울까요|덮어|교체|복원|취소하면|종료할까요/.test(
        message,
      );
    label.textContent =
      kind === "input"
        ? "내용 입력"
        : kind === "notice"
          ? "알림"
          : danger
            ? "변경 전 확인"
            : "한 번 더 확인해요";
    label.id = "studioTitle";
    text.id = "studioDescription";
    text.textContent = message;
    dialog.setAttribute("aria-labelledby", label.id);
    dialog.setAttribute("aria-describedby", text.id);
    form.append(label, text);
    const field = document.createElement("input");
    field.value = initial;
    field.setAttribute("aria-label", message);
    field.autocomplete = "off";
    if (kind === "input") form.append(field);
    const row = document.createElement("div");
    row.className = "row";
    const yes = document.createElement("button"),
      no = document.createElement("button");
    yes.className = danger ? "danger" : "primary";
    yes.type = "submit";
    yes.value = "ok";
    yes.textContent =
      kind === "notice"
        ? "확인"
        : kind === "input"
          ? "입력 완료"
          : /제출할까요/.test(message)
            ? "제출하기"
            : /영구 삭제/.test(message)
              ? "삭제하기"
              : "확인";
    no.type = "button";
    no.textContent = "취소";
    no.onclick = () => dialog.close("cancel");
    if (kind !== "notice") row.append(no);
    row.append(yes);
    form.append(row);
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener(
      "close",
      () => {
        const ok = dialog.returnValue === "ok";
        dialog.remove();
        resolve(ok ? field.value : null);
      },
      { once: true },
    );
    dialog.showModal();
    if (kind === "input") {
      field.focus();
      field.select();
    } else if (danger && kind === "confirm") no.focus();
    else yes.focus();
  });
}
export async function askFirst(message: string) {
  return (await ask("confirm", message)) !== null;
}
export function askText(message: string, value = "") {
  return ask("input", message, value);
}
export async function inform(message: string) {
  await ask("notice", message);
}
