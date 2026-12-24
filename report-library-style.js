export const libraryStyle=`
#reportLibrary{--rlEdge:#303e49;--rlHint:#a7bbcc;inset:0;margin:auto;box-sizing:border-box;padding:0;color:#edf4fa;background:#111820;
  width:min(860px,96vw);max-width:none;height:min(730px,92dvh);max-height:96dvh;overflow:hidden;
  border:1px solid #3b4956;border-radius:15px;box-shadow:0 18px 90px #0009;
  font:15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color-scheme:dark;text-align:left}
#reportLibrary[open]{display:flex;flex-direction:column}
#reportLibrary::backdrop{background:#03070cd1}
#reportLibrary [hidden]{display:none!important}
#reportLibrary :is(button,select){color:inherit;border:1px solid #394854;background:#1e2b36;border-radius:8px;
  display:flex;align-items:center;justify-content:center;padding:8px 14px;font:inherit;letter-spacing:0;
  cursor:pointer;min-height:44px;min-width:44px;touch-action:manipulation;flex-shrink:0}
#reportLibrary :is(button,select,input):focus-visible{outline:2px solid #ffb98b;outline-offset:-2px}
#reportLibrary button:disabled{opacity:.48;cursor:default}
#reportLibrary button:hover:enabled{background:#293a49;color:white}
#reportLibrary svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-linejoin:round;stroke-linecap:round;stroke-width:1.7;flex:none}
#reportLibrary .rlHead,#rlFilter,#rlFoot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 26px;border-bottom:1px solid var(--rlEdge)}
#reportLibrary h2{position:static;margin:0;color:white;font:600 22px/1.5 "Microsoft YaHei",sans-serif;letter-spacing:.02em}
#rlScope,#rlFilter,#reportLibrary small,#rlCount,#reportLibrary time{color:var(--rlHint);font-size:13px}
#reportLibrary #rlClose,#reportLibrary .rlDelete{border:0;background:transparent;color:var(--rlHint);padding:6px}
#rlFilter{padding-block:10px}
#rlFilter label{display:flex;gap:12px;align-items:center}
#rlFilter select{color:white;font-size:14px;padding-inline:10px}
#rlBody{overflow:auto;flex:1;padding:0 24px;overscroll-behavior:contain;scrollbar-width:thin}
#reportLibrary .rlRow{display:flex;align-items:center;position:relative;border-bottom:1px solid var(--rlEdge);padding:6px 0;gap:5px}
#reportLibrary .rlRow label{display:grid;place-items:center;cursor:pointer;width:44px;min-height:56px;flex:none}
#reportLibrary input[type=checkbox]{appearance:auto;position:static;display:block;accent-color:#ffad76;width:20px;height:20px;cursor:pointer;margin:0}
#reportLibrary .rlRead{background:transparent;border:0;padding:10px 6px;text-align:left;flex:1;min-width:0;justify-content:space-between;gap:8px;white-space:normal}
#reportLibrary .rlRead span{color:#bfceda;font-size:14px}
#reportLibrary .rlRead svg{color:var(--rlHint)}
#reportLibrary .rlMeta{display:flex;align-items:center;gap:3px 16px;flex-wrap:wrap;margin-bottom:4px}
#reportLibrary .rlMeta b{color:#8ce1cd;font-size:16px}
#reportLibrary [data-kind=engine] b{color:#9fd6ff}
#reportLibrary .chosen{background:#ffb8770e}
#reportLibrary .rlConfirm{display:flex;align-items:center;gap:8px;justify-content:flex-end;position:absolute;inset:0;background:#19222d;padding:6px;border-radius:6px}
#reportLibrary .rlRow:has(.rlConfirm)>:not(.rlConfirm){visibility:hidden}
#reportLibrary .rlDanger{color:#ffb196}
#rlFoot{border-bottom:0;border-top:1px solid var(--rlEdge);justify-content:flex-end}
#rlFoot:empty{display:none}
#rlCount,#rlBack{margin-right:auto}
#reportLibrary .rlPrimary{background:#ffac70;color:#271405;font-weight:600;border-color:transparent}
#reportLibrary .rlPrimary:hover:enabled{background:#ffc397;color:#251302}
#reportLibrary .rlEmpty{min-height:100%;max-width:330px;display:grid;align-content:center;justify-items:center;text-align:center;gap:10px;color:var(--rlHint);margin:auto}
#reportLibrary .rlEmpty svg{width:42px;height:42px;color:#ffb680}
#reportLibrary strong{font-size:18px;color:#f0f6fc}
#reportLibrary .rlResults{padding-block:18px}
#reportLibrary table{border-collapse:collapse;width:100%;margin:16px 0;font:inherit;table-layout:fixed}
#reportLibrary :is(th,td){padding:9px;text-align:right;border-bottom:1px solid var(--rlEdge);overflow-wrap:anywhere;white-space:normal}
#reportLibrary :is(th,td):first-child{color:#b4c6d5;text-align:left}
#reportLibrary :is(th,td):last-child{color:#89e2cd}
#reportLibrary th{background:#192530;vertical-align:top}
#reportLibrary time{display:inline-block;vertical-align:top;font-weight:400}
#reportLibrary .rlAnalysis{padding:12px 18px;border-left:3px solid #7ae0c6;background:#17302f;color:#98e7d5;margin:12px 0 6px}
#reportLibrary p{margin:6px 0 0;font:inherit;color:#e2edee;overflow-wrap:anywhere;white-space:pre-line}
@media(max-width:600px){
  #reportLibrary{font-size:14px;height:96dvh}
  #reportLibrary .rlHead,#rlFilter,#rlFoot{padding:10px 13px;gap:6px}
  #rlBody{padding-inline:10px}
  #reportLibrary .rlRow{gap:0}
  #reportLibrary .rlMeta{display:grid}
  #reportLibrary .rlMeta b{font-size:15px}
  #reportLibrary .rlRead span{font-size:13px}
  #reportLibrary .rlRead svg{display:none}
  #reportLibrary .rlRow label{width:36px}
  #reportLibrary button{padding:6px 9px}
  #rlFoot{flex-wrap:wrap}
  #rlCount{width:100%}
  #rlFilter label{font-size:0;gap:0}
  #reportLibrary :is(th,td){padding:8px 3px;font-size:12px}
  #reportLibrary th time{font-size:11px}
  #reportLibrary .rlConfirm span{font-size:12px}
}
`;
