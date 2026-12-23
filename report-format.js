export function guardCell(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // 防公式注入：= + @ 或制表/回车/空白开头，或减号后非数字（负数数值保留）加撇号。
  return /^[=+@\t\r]|^-(?!\d)|^\s/.test(s) ? "'" + s : s;
}
export function csvCell(v) {
  const s = guardCell(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function fmtTime(ts) {
  const d = new Date(ts);
  const p = (x) => String(x).padStart(2, "0");
  return (
    d.getFullYear() +
    "-" + p(d.getMonth() + 1) +
    "-" + p(d.getDate()) +
    " " + p(d.getHours()) +
    ":" + p(d.getMinutes())
  );
}
export function fileStamp(ts) {
  const d = new Date(ts);
  const p = (x) => String(x).padStart(2, "0");
  return (
    "" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    "-" + p(d.getHours()) + p(d.getMinutes())
  );
}

export const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
