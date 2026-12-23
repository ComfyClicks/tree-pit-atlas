const params = new URL(location.href).searchParams;
const year = params.get("year");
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
const reference = params.get("reference");
if (reference && Array.from(picker.options).some((o) => o.value === reference))
  picker.value = reference;
margins.checked = params.get("margins") === "1";
function show() {
  document.body.classList.toggle("uncertainty", margins.checked);
  for (const span of document.querySelectorAll<HTMLElement>("[data-ref]")) {
    span.hidden = span.dataset.ref !== picker.value;
  }
}
for (const field of [picker, margins]) {
  field.closest("label")!.hidden = false;
  field.addEventListener("change", () => {
    const url = new URL(location.href);
    if (picker.selectedIndex > 0)
      url.searchParams.set("reference", picker.value);
    else url.searchParams.delete("reference");
    if (margins.checked) url.searchParams.set("margins", "1");
    else url.searchParams.delete("margins");
    history.replaceState(null, "", url);
    show();
  });
}
addEventListener("pageshow", show);
show();
export {};

const method = document.querySelector<HTMLDetailsElement>("#method")!;
document.querySelector("#learn")!.addEventListener("click", () => {
  method.open = true;
});
if (location.hash === "#method") method.open = true;
