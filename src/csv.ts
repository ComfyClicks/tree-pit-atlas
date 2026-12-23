export const quote = (v: string | number) =>
  '"' +
  (typeof v === "number"
    ? String(v)
    : v.replace(/^(\s*[=+@-])/, "'$1").replaceAll('"', '""')) +
  '"';
