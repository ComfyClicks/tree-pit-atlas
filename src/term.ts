// Start times in New York. A certified result does not verify an oath of office.
const state = Date.parse("2027-01-01T00:00:00-05:00");
const house = Date.parse("2027-01-03T12:00:00-05:00");
const picker = document.querySelector<HTMLElement>(".termPicker")!;
const requested = new URL(location.href).searchParams.get("year");
const choice = requested === "2027" || requested === "2026" ? requested : "";
picker.querySelector<HTMLInputElement>(`input[value="${choice}"]`)!.checked =
  true;
picker.hidden = false;
let timer: number | undefined;

function applyTerm() {
  const year = picker.querySelector<HTMLInputElement>("input:checked")!.value;
  const now = Date.now();
  const url = new URL(location.href);
  if (year) url.searchParams.set("year", year);
  else url.searchParams.delete("year");
  history.replaceState(null, "", url);
  const profile = document.querySelector<HTMLElement>("[data-profile]");
  const chamber = profile?.dataset.profile;
  const status = document.querySelector<HTMLElement>("#termStatus")!;
  const change = (slug: string) => (slug === "house" ? house : state);
  const next = (slug: string) =>
    slug !== "council" && (year ? year === "2027" : now >= change(slug));
  for (const group of document.querySelectorAll<HTMLElement>(
    "[data-office],[data-profile]",
  )) {
    const office = group.dataset.office ?? group.dataset.profile!;
    const showNext = next(office);
    for (const slot of group.querySelectorAll<HTMLElement>("[data-cycle]")) {
      slot.hidden = (slot.dataset.cycle === "2027") !== showNext;
    }
    for (const row of group.querySelectorAll<HTMLElement>("li[data-name]")) {
      row.dataset.name = row.querySelector(
        ".member:not([hidden]) strong",
      )!.textContent!;
    }
    const tag = group.querySelector<HTMLElement>(".period");
    if (tag)
      tag.textContent =
        office === "council"
          ? "2026–29"
          : showNext
            ? now < change(office)
              ? "2027 · incoming"
              : "2027 · results"
            : "2026";
  }
  if (chamber) {
    const incoming = next(chamber);
    const start =
      chamber === "house" ? "Jan 3, 2027 at noon ET" : "Jan 1, 2027";
    status.textContent =
      chamber === "council"
        ? "2026–29 Council · reviewed Dec 22, 2026"
        : incoming
          ? now < change(chamber)
            ? "Incoming · term starts " + start
            : "2027 term · seating unverified"
          : "Dec 22, 2026 roster · next term " + start;
    document.title =
      profile!.querySelector(".identity:not([hidden]) h1")!.textContent +
      " · " +
      profile!.dataset.area +
      " · Tree Pit Atlas";
  } else {
    status.textContent =
      year === "2026" || (!year && now < state)
        ? "Roster · Dec 22, 2026"
        : !year && now < house
          ? "State · 2027 results   /   House · 119th Congress"
          : now < house
            ? "2027 preview · State Jan 1 · House Jan 3 at noon ET"
            : "2027 results · seating unverified";
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    'a[href^="."]',
  )) {
    const href = new URL(a.href);
    if (year) href.searchParams.set("year", year);
    else href.searchParams.delete("year");
    a.setAttribute(
      "href",
      a.getAttribute("href")!.split(/[?#]/)[0] + href.search + href.hash,
    );
  }
  document.dispatchEvent(new Event("rosterchange"));
  clearTimeout(timer);
  const until = [state, house].find((time) => time > now);
  if (until)
    timer = window.setTimeout(applyTerm, Math.min(until - now, 2147483647));
}
picker.addEventListener("change", applyTerm);
addEventListener("pageshow", (e) => {
  if (e.persisted) applyTerm();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) applyTerm();
});
applyTerm();
export {};
