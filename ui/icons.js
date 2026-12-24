function icon(kind, s, size = 24) {
  return (
    '<svg aria-hidden="true" class="atom-icon ' +
    kind +
    '" viewBox="0 0 ' +
    size +
    " " +
    size +
    '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">' +
    s +
    "</svg>"
  );
}
const ticks = Array.from(
  { length: 13 },
  (_, i) =>
    '<path d="M16 3.2v' +
    (i % 3 === 0 ? 3.8 : 2.0) +
    '" ' +
    (i > 9 ? 'class="highlight"' : "") +
    ' transform="rotate(' +
    (-120 + i * 20) +
    ' 16 17)"/>',
).join("");
export const dial = icon(
  "dial",
  ticks +
    '<path d="M7.5 22a10 10 0 0 1 17 0" stroke-opacity=".32" stroke-width="1"/><path d="M12.5 26h7" stroke-width="1.3"/><g class="hand"><path d="M14.4 15.9 23.6 9.4 17.1 18.6Z" fill="var(--copper)" stroke="none"/><circle cx="16" cy="17" r="2.6" stroke-width="1.9" class="highlight"/></g>',
  32,
);
export const notebook = icon(
  "archive",
  '<path d="M5 2.7h15v18.6H5z" stroke-width="1.45"/><path d="M3 7h4M3 12h4M3 17h4" stroke-width="1.55"/><path d="M10 16.5h6" stroke-width="1" stroke-opacity=".7"/><path d="m9 12 2-2 1.8 1.5 3.8-4.3" class="ink" stroke="var(--copper)" stroke-width="1.55"/><circle cx="16.6" cy="7.2" r=".85" fill="var(--copper)" stroke="var(--copper)" stroke-width=".8"/>',
);

export const probePath = "M2 12H6L9 5L13 19L16 12H22M17 4H21V8M7 20H3V16";
// One 24-unit drafting grid. Only the dial and notebook require a second ink.
const paths = {
  probe: probePath,
  piston:
    "M4 3H17V11H4ZM4 6H17M9 11L14 17M12 11L16 15M20 18a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
  balance:
    "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM8 5V2H16V5M8 19V22H16V19M12 7V12L15.5 14M22 11V13",
  section:
    "M9 3H5L2 6V18L5 21H9ZM15 3H19L22 6V18L19 21H15ZM15 9L20 4M15 15L22 8M15 21L22 14",
  layers: "M2 7L12 2L22 7L12 12ZM2 11.5L12 16.5L22 11.5M2 16L12 21L22 16",
  gear: "M13 9a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM8 8V10M8 2V4M8 14V16M1 9H3M13 9H15M16 12a4 4 0 1 1-0.01 0M16 15V17M16 10V12M16 20V22M10 16H12M20 16H22",
  dial: "M4 18a10 10 0 1 1 16 0M12 3V6M6 5L8 8M2 12H5M19 12H22M11 14L17 8M8 20H16M12 14a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z",
  crown: "M2 11H7V14H2M7 5H18L21 8V17L18 20H7ZM7 9H20M7 12.5H21M7 16H20",
  caliper: "M3 4V19L7 15V10H21V5H3M11 3V16L15 19V3M6 5V7M18 5V7",
  film: "M2 5H22V19H2ZM5 5V8M9 5V8M15 5V8M19 5V8M5 16V19M9 16V19M15 16V19M19 16V19M10 10L14 12L10 14Z",
  book: "M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20M5 9H8M16 9H19",
  plot: "M3 3V21H21M6 15L11 9L14 12L21 4M17 4H21V8",
  stylus: "M4 13L15 2L21 8L10 19L3 21ZM12 5L18 11M4 13L10 19M15 20H21",
  focus:
    "M3 8V3H8M16 3H21V8M3 16V21H8M16 21H21V16M12 6V18M6 12H18M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  history: "M3 4V10H9M3 10A9 9 0 1 1 5 18M12 7V12L16 14",
  resume: "M6 4L20 12L6 20Z",
  archive: "M5 3H20V21H5ZM3 7H7M3 12H7M3 17H7M10 12L12 10L14 12L17 8M10 16H16",
  pause: "M6 4H9V20H6ZM15 4H18V20H15Z",
  exit: "M14 3H4V21H14M10 12H22L17 7M22 12L17 17",
};
export function iconCSS() {
  return (
    ":root{" +
    Object.entries(paths)
      .map(([key, d]) => {
        const svg =
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.75" stroke-linejoin="bevel" stroke-linecap="square"><path d="' +
          d +
          '"/></svg>';
        return (
          "--ico-" +
          key +
          ':url("data:image/svg+xml,' +
          encodeURIComponent(svg) +
          '");'
        );
      })
      .join("") +
    "}"
  );
}
