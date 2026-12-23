export const reportStyle = `
#labReport {
  --edge:#303b46; --muted:#a4b3c3; --ice:#9adcf9; --warm:#ffad72;
  color-scheme:dark; color:#f2f6fa; background:#111820;
  width:min(1000px,95vw); max-width:none; max-height:93dvh;
  overflow:hidden; padding:0; border:1px solid #394858; border-radius:14px;
  font:14px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;
  font-variant-numeric:tabular-nums; box-shadow:0 26px 90px #0009;
}
#labReport[open] {display:flex;flex-direction:column}
#labReport::backdrop {background:#02060bc9}
#labReport :is(h2,h3) {position:static; margin:0; font-weight:600; font-family:inherit;
  letter-spacing:.02em; font-size:20px; line-height:1.4; text-wrap:balance}
#labReport h3 {font-size:15px;display:flex;align-items:center;gap:8px}
#labReport p {font:inherit; color:#c7d2de; margin:10px 0 0; white-space:pre-line; overflow-wrap:anywhere;line-height:1.8}
#labReport :is(button,summary) {cursor:pointer;touch-action:manipulation}
#labReport button {
  border:1px solid #394755;border-radius:7px;padding:7px 12px;gap:6px;
  color:#dfebf5;background:#1d2935; font:inherit; font-size:13px; min-height:36px;
}
#labReport :is(button,input,summary,.rTable):focus-visible {outline:2px solid var(--ice);outline-offset:2px}
#labReport button:hover {background:#2b4154;border-color:#69889c}
#labReport button:disabled {opacity:.55;cursor:wait}
#labReport svg {width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#labReport .rBar {display:flex;align-items:center;gap:9px;padding:18px 26px;border-bottom:1px solid var(--edge)}
#labReport .rBar>div {margin-right:auto}
#labReport :is(.rMeta,.rLine span,.rHint,summary span) {color:var(--muted);font-size:12px;font-weight:400}
#labReport .rMeta {margin-top:3px}
#labReport #rClose {padding:8px;margin-left:6px;border-color:transparent;background:transparent}
#labReport #rClose:hover {background:#ffffff14}
#labReport .rScroll {display:grid;grid-template-columns:minmax(0,1.7fr) minmax(300px,1fr);
  overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#546578 transparent}
#labReport .rScroll>div {min-width:0;padding:24px 26px}
#labReport .rStats {display:grid;grid-template-columns:1fr 1fr 1.05fr;margin-bottom:26px;color:var(--muted);font-size:13px}
#labReport .rStats>div+div {border-left:1px solid var(--edge);padding-left:16%}
#labReport .rStats b {display:flex;align-items:baseline;gap:8px;color:#f1f6fc;font:600 34px/1.2 "Segoe UI",sans-serif;margin-top:5px}
#labReport .rStats em {font:400 19px "Segoe UI",sans-serif;color:var(--muted)}
#labReport .rStats span {font:600 14px "Microsoft YaHei",sans-serif;color:var(--ice)}
#labReport .rStats .warn {color:var(--warm)}
#labReport .rLine {display:flex;justify-content:space-between;align-items:center}
#labReport .rTiming {display:grid;grid-template-columns:repeat(12,1fr);background:#0a1119;
  border:1px solid var(--edge);border-radius:7px;margin:13px 0 0;overflow:hidden}
#labReport .rTiming>div {text-align:center;padding:9px 0; color:var(--ice);font:13px/1.4 Consolas,monospace}
#labReport .rTiming span {color:var(--muted);font-size:11px}
#labReport .rTiming svg {display:block;width:100%;height:35px;margin:2px 0 6px}
#labReport .rTiming path {vector-effect:non-scaling-stroke}
#labReport .rTiming .miss {background:#39251e;color:var(--warm)}
#labReport .miss span {color:inherit}
#labReport .rTiming .selected {background:#1d3649}
#labReport .rScroll .rDetail {grid-column:1;padding-top:0}
#labReport .rFrame {display:grid;grid-template-columns:1.15fr 1fr;align-items:center;gap:24px;
  border-top:1px solid var(--edge);padding:19px 0}
#labReport img {display:block;width:100%;height:148px;object-fit:contain;background:#090f16;border-radius:7px}
#labReport dl {display:grid;grid-template-columns:1fr auto;margin:8px 0 0;font-size:13px;line-height:2}
#labReport dt {color:var(--muted)}
#labReport dd {margin:0;text-align:right}
#labReport details {border-top:1px solid var(--edge)}
#labReport summary {padding:13px 0;font-weight:600}
#labReport summary:hover {color:var(--ice)}
#labReport details[open] {padding-bottom:16px}
#labReport .rTable {overflow:auto;max-height:240px;margin-top:10px}
#labReport table {width:100%;border-collapse:collapse;white-space:nowrap;font-size:12px}
#labReport :is(td,th) {padding:6px 9px;border-bottom:1px solid var(--edge);text-align:right}
#labReport th {background:#1d2935;position:sticky;top:0}
#labReport .rTutor {grid-column:2;grid-row:1/3;background:linear-gradient(160deg,#1b2c3c,#131d27 66%);border-left:1px solid var(--edge)}
#labReport .rTutor h3 {color:var(--ice);font-size:17px}
#labReport .rTutor h3 svg {width:21px;height:21px}
#labReport .rThread {position:relative;max-height:clamp(165px,32dvh,350px);overflow:auto;scrollbar-width:thin}
#labReport .rThread:not(:empty) {border-top:1px solid #ffffff21;margin-top:12px}
#labReport .rThread>div:first-child {margin:0;border:0}
#labReport .rThread>div {padding-top:14px;margin-top:14px;border-top:1px solid #ffffff21;overflow-wrap:anywhere}
#labReport .rThread p {margin-top:5px}
#labReport .rActions {display:flex;gap:8px;flex-wrap:wrap;margin:20px 0 16px}
#labReport .rActions button {color:#c9e6f7;border-color:#456078;background:#1c3041}
#labReport .rActions button:hover {background:#264259}
#labReport .rActions .rPrimary {width:100%;background:var(--ice);color:#081929;font-weight:600;margin-bottom:5px}
#labReport .rActions .rPrimary:hover {background:#bcf0ff}
#labReport form {display:flex;align-items:center;gap:6px;margin:16px 0 9px}
#labReport input {flex:1;min-width:0;cursor:text;margin:0;background:#0d161f;border:1px solid #44576a;
  padding:0 12px;height:40px;color:white;font:inherit}
#labReport input::placeholder {color:var(--muted)}
#labReport form button {background:var(--ice);color:#081929;padding:10px}
@media(max-width:780px) {
  #labReport .rScroll {display:block}
  #labReport .rScroll>div {padding:18px}
  #labReport .rTutor {border:1px solid var(--edge);border-width:1px 0}
  #labReport .rFrame {border-top:0}
  #labReport .rBar {padding:14px 18px}
}
@media(max-width:530px) {
  #labReport {width:96vw;max-height:96dvh}
  #labReport .rBar {padding:12px 14px;gap:5px}
  #labReport h2 {font-size:16px}
  #labReport .rBar button {font-size:12px;padding:6px;white-space:nowrap}
  #labReport .rBar button:not(#rClose) svg {display:none}
  #labReport #rClose {margin:0;padding:6px}
  #labReport .rMeta {font-size:10px}
  #labReport .rStats {font-size:12px;grid-template-columns:.9fr 1fr 1.15fr;margin-bottom:17px}
  #labReport .rStats>div+div {padding-left:11%}
  #labReport .rStats b {font-size:26px;gap:4px}
  #labReport .rStats em {font-size:16px}
  #labReport .rTiming {grid-template-columns:repeat(6,1fr)}
  #labReport .rTiming>div {padding:5px 0}
  #labReport .rTiming svg {height:22px;margin:0 0 3px}
  #labReport .rFrame {grid-template-columns:1fr 1.1fr;gap:12px}
  #labReport .rFrame h3 {font-size:13px}
  #labReport img {height:155px}
  #labReport dl {font-size:12px}
  #labReport input {font-size:16px}
}
@media(max-width:375px) {
  #labReport .rMeta span {display:none}
  #labReport .rMeta time {display:block}
  #labReport .rBar {padding:10px}
}
@media(prefers-reduced-motion:reduce) {
  #labReport button {transition:none;transform:none}
}
`;
