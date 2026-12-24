export const entryStyle = `
#openReport {display:none}
body:is(.inLab,.crowning) header #openReport {
  display:inline-flex;flex:none;align-items:center;justify-content:center;
  gap:8px;min-height:44px;padding:0 17px;border-radius:9px;
  color:#241608;background:#ffac70;border:1px solid #ffc398;
  font:650 16px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;letter-spacing:.03em;
  white-space:nowrap;touch-action:manipulation
}
#openReport svg {width:21px;height:21px;stroke:currentColor;stroke-width:1.8;fill:none;stroke-linejoin:round}
body:is(.inLab,.crowning) header #openReport:hover {background:#ffc69c;color:#15110d}
#openReport:focus-visible {outline:3px solid white;outline-offset:3px}
body.crowning .tools #strap {display:none}
@media(max-width:1150px) {
  body:is(.inLab,.crowning) header #openReport {padding-inline:12px;gap:6px;font-size:15px}
  body.inLab #help {padding-inline:5px}
  body.inLab #ask {padding-inline:5px}
  body.inLab #full {padding-inline:3px}
}
@media(min-width:901px) and (max-width:1030px) {
  body.inLab #help {font-size:0}
  body.inLab #help::after {content:"?";font-size:17px}
}
@media(max-width:850px) {
  body.crowning header {top:4px;align-items:center}
  body.crowning header nav {top:49px}
}
@media(max-width:500px) {
  body:is(.inLab,.crowning) header #openReport {padding-inline:9px;font-size:14px;gap:4px}
  body:is(.inLab,.crowning) header #openReport svg {width:18px}
  body.inLab header {gap:2px}
  body.inLab #help {padding-inline:4px}
  body.inLab #ask {padding-inline:4px}
  body.crowning .tools {gap:7px}
}
@media(max-width:410px) {
  body:is(.inLab,.crowning) #modelNav {gap:6px}
  body:is(.inLab,.crowning) #modelNav button+button {padding-left:6px}
  body:is(.inLab,.crowning) #modelNav button svg {display:none}
}
@media(max-width:365px) {
  body.inLab header>svg {display:none}
  body:is(.inLab,.crowning) header #openReport {padding-inline:7px;letter-spacing:0}
}
`;

export const reportStyle = `
#labReport {
  --edge:#303b46; --muted:#a4b3c3; --ice:#9adcf9; --warm:#ffad72;
  color-scheme:dark; color:#f2f6fa; background:#111820;
  width:min(1090px,95vw); max-width:none; max-height:94dvh;
  overflow:hidden; padding:0; border:1px solid #394858; border-radius:14px;
  font:15px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;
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
  display:flex;align-items:center;justify-content:center;
  color:#dfebf5;background:#1d2935; font:inherit; font-size:15px; min-height:44px;min-width:44px;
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
#labReport #rHistory {color:#ffc294;border-color:#926447;background:#35281f}
#labReport .rBar button {flex:none}
@media(max-width:735px) {
  #labReport .rBar {display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:12px 14px;position:relative}
  #labReport .rBar:has(#rHistory) {grid-template-columns:repeat(3,minmax(0,1fr))}
  #labReport .rBar>div {grid-column:1/-1;margin-right:34px}
  #labReport #rClose {position:absolute;right:5px;top:8px}
}
#labReport .rScroll {display:grid;grid-template-columns:minmax(0,1.6fr) minmax(315px,1fr);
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
#labReport .rActions button {width:100%;color:#d8ebf7;border-color:#456078;background:#1c3041}
#labReport .rActions button[data-topic] {justify-content:space-between;text-align:left;padding-inline:14px}
#labReport .rActions button svg {flex:none}
#labReport .rActions button:hover {background:#264259}
#labReport .rActions .rPrimary {width:100%;background:var(--ice);color:#081929;font-weight:600;margin-bottom:5px}
#labReport .rActions .rPrimary:hover {background:#bcf0ff}
#labReport form {display:flex;align-items:center;gap:6px;margin:16px 0 9px}
#labReport input {flex:1;min-width:0;cursor:text;margin:0;background:#0d161f;border:1px solid #44576a;
  padding:0 12px;height:44px;color:white;font:inherit;border-radius:7px}
#labReport input::placeholder {color:var(--muted)}
#labReport form button {background:var(--ice);color:#081929;padding:10px}
#labReport[data-model=m01] {--ice:#82e2cb}
#labReport[data-model=m01] .rTutor {background:linear-gradient(150deg,#18302f,#131d24 75%)}
#labReport[data-model=m01] .rActions button[data-topic] {background:#193030;border-color:#42615e;color:#e0f8f4}
#labReport[data-model=m01] .rActions button[data-topic]:hover {background:#244644}
#labReport[data-model=m01] .rStats b {flex-wrap:wrap;gap:4px;overflow-wrap:anywhere;font-size:clamp(22px,2.5vw,34px)}
#labReport .rPower {margin:16px 0 12px;display:grid;gap:12px}
#labReport .rPower div {display:grid;grid-template-columns:5em 1fr 5em;align-items:center;font-size:14px;color:#c5d4e2}
#labReport .rPower b {text-align:right;color:#fff}
#labReport .rPower meter {width:100%;height:10px;appearance:none;overflow:hidden;border:0;border-radius:6px;background:#2b3947}
#labReport .rPower meter::-webkit-meter-bar {background:#2b3947;border:none;height:10px}
#labReport .rPower meter::-webkit-meter-optimum-value {background:var(--ice)}
#labReport .rPower meter::-moz-meter-bar {background:var(--ice)}
#labReport .rPower>div:not(:last-child) {--ice:#7e99b3}
#labReport .rDetail details p {margin-top:0}
#labReport .rFinding {display:flex;align-items:baseline;gap:10px 18px;flex-wrap:wrap;
  border-top:1px solid var(--edge);padding:12px 0;font-size:15px}
#labReport .rFinding span {font-size:14px;color:var(--ice)}
#labReport[data-model=m01] .rDetail summary {padding-block:11px}
@media(max-width:780px) {
  #labReport .rScroll {display:block}
  #labReport .rScroll>div {padding:18px}
  #labReport .rTutor {border:1px solid var(--edge);border-width:1px 0}
  #labReport .rFrame {border-top:0}
  #labReport .rBar {padding:14px 18px}
}
@media(max-width:530px) {
  #labReport {width:96vw;max-height:96dvh}
  #labReport .rBar {display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px 16px;position:relative}
  #labReport .rBar>div {grid-column:1/-1}
  #labReport h2 {font-size:18px}
  #labReport .rBar button {font-size:14px;padding:6px;white-space:nowrap}
  #labReport .rBar:has(#rHistory) {gap:5px;padding-inline:10px}
  #labReport .rBar:has(#rHistory) button:not(#rClose) {font-size:13px;padding-inline:2px}
  #labReport #rClose {position:absolute;right:10px;top:12px;margin:0;padding:6px}
  #labReport .rMeta {font-size:12px}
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
  #labReport[data-model=m01] .rFrame {grid-template-columns:1fr;gap:12px}
  #labReport[data-model=m01] img {height:190px}
  #labReport[data-model=m01] .rStats em {font-size:14px}
  #labReport[data-model=m01] .rStats>div+div {padding-left:8%}
}
@media(max-width:425px) {
  #labReport .rBar:has(#rHistory) button:not(#rClose) svg {display:none}
}
@media(prefers-reduced-motion:reduce) {
  #labReport button {transition:none;transform:none}
}
`;
