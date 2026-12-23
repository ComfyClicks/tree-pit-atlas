const year = new URL(location.href).searchParams.get("year");
if (year === "2027" || year === "2026") {
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    'a[href^="."]',
  )) {
    const u = new URL(a.href);
    u.searchParams.set("year", year);
    a.href = u.href;
  }
}
const picker = document.querySelector<HTMLSelectElement>("#reference")!;
const margins = document.querySelector<HTMLInputElement>("#margins")!;
function show() {
  document.body.classList.toggle("uncertainty", margins.checked);
  for (const span of document.querySelectorAll<HTMLElement>("[data-ref]")) {
    span.hidden = span.dataset.ref !== picker.value;
  }
}
for (const field of [picker, margins]) {
  field.closest("label")!.hidden = false;
  field.addEventListener("change", show);
}
addEventListener("pageshow", show);
show();
export {};

const method = document.querySelector<HTMLDetailsElement>("#method")!;
document.querySelector("#learn")!.addEventListener("click", () => {
  method.open = true;
});
if (location.hash === "#method") method.open = true;
