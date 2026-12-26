export async function automateDialogs(p, value = () => "") {
  await p.exposeFunction("testDialogText", value);
  await p.addInitScript(() => {
    new MutationObserver(async () => {
      for (const d of document.querySelectorAll(
        "dialog.studioDialog[open]:not([data-handled])",
      )) {
        d.dataset.handled = "yes";
        const input = d.querySelector("input");
        if (input) input.value = await window.testDialogText();
        d.querySelector("button[type=submit]").click();
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
  });
}
