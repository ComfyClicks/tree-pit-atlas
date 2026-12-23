// This module runs solely on the small, pre-rendered directory.
const field = (id: string) =>
  document.querySelector<HTMLInputElement>("#" + id)!;
const query = field("person"),
  chamber = field("office"),
  order = field("sort");
const url = new URL(location.href);
for (const control of [query, chamber, order]) {
  const initial = url.searchParams.get(control.id);
  if (initial) control.value = initial;
  if (!control.value && control instanceof HTMLSelectElement)
    control.selectedIndex = 0;
}
const groups = Array.from(
  document.querySelectorAll<HTMLElement>("[data-office]"),
);
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f.]/g, "")
    .toLowerCase();
function update() {
  const url = new URL(location.href);
  document.body.classList.toggle("inventory", order.value === "total");
  const terms = normalize(query.value).replace(/#/g, "").trim().split(/\s+/);
  let count = 0;
  for (const group of groups) {
    const list = group.querySelector("ol")!;
    const rows = Array.from(list.querySelectorAll<HTMLLIElement>("li"));
    const key = order.value;
    const original = rows.slice();
    rows.sort((a, b) => {
      const diff =
        key === "name"
          ? a.dataset.name!.localeCompare(b.dataset.name!, "en")
          : key === "district"
            ? Number(a.dataset.id) - Number(b.dataset.id)
            : Number(b.dataset[key]) - Number(a.dataset[key]);
      return diff || Number(a.dataset.id) - Number(b.dataset.id);
    });
    let found = 0;
    for (const row of rows) {
      const matches = normalize(row.dataset.name! + " " + row.dataset.search!);
      row.hidden =
        (chamber.value !== "" && group.dataset.office !== chamber.value) ||
        !terms.every((t) =>
          /^\d+$/.test(t)
            ? Number(t) === Number(row.dataset.id)
            : matches.includes(t),
        );
      if (!row.hidden) found++;
    }
    if (rows.some((row, i) => row !== original[i]))
      list.replaceChildren(...rows);
    group.hidden = !found;
    count += found;
  }
  field("matches").textContent =
    count === 0
      ? "No matching districts"
      : count + (count === 1 ? " district" : " districts");
  for (const control of [query, chamber, order]) {
    if (control.value && (control !== order || order.value !== "count"))
      url.searchParams.set(control.id, control.value);
    else url.searchParams.delete(control.id);
  }
  history.replaceState(null, "", url);
}
for (const control of [query, chamber, order]) control.oninput = update;
field("clear").onclick = () => {
  query.value = "";
  chamber.value = "";
  order.value = "count";
  update();
  query.focus();
};
document.addEventListener("rosterchange", update);
update();
function method() {
  if (location.hash === "#method")
    document.querySelector<HTMLDetailsElement>("#method")!.open = true;
}
method();
addEventListener("hashchange", method);
