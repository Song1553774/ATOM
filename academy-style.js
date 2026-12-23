export const style = `
.acEntry{display:flex;flex:none;gap:6px;align-items:center}
.acEntry #academyOpen,#labPanel #academyLab{font-size:12px;font-weight:600;color:#ffbd8a;border:1px solid #ffab6c44;background:#fca4650c;border-radius:6px;padding:6px 10px;line-height:1.35;white-space:normal}
.acEntry #academyOpen{width:100%;text-align:left;margin:3px 0}
#academy{position:fixed;inset:0 20px 0 auto;margin:auto 0;box-sizing:border-box;width:min(382px,calc(100vw - 28px));height:fit-content;max-height:calc(100dvh - 54px);overflow:auto;overscroll-behavior:contain;padding:18px 20px 21px;border:1px solid #acbbc744;border-radius:15px;color:#f5f7fa;background:linear-gradient(155deg,#19202a,#10141b 65%);box-shadow:0 24px 64px #0009;font:14px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;color-scheme:dark;pointer-events:auto;text-align:left;letter-spacing:normal}
#academy::backdrop{background:#04080d30}
#academy *{box-sizing:border-box}
#academy [hidden]{display:none!important}
#academy button,#academy select,#academy textarea{border-radius:7px;border:1px solid #ffffff25;padding:8px 10px;min-height:35px;height:auto;color:#e1e8f1;background:#202833;font:inherit;font-size:13px;line-height:1.4;cursor:pointer}
#academy button:hover,.acEntry #academyOpen:hover{border-color:#ffb580;color:#ffbf90}
#academy button:disabled{opacity:.52;cursor:default}
#academy button.acPrimary{background:#f4a36c;color:#14181e;font-weight:650}
#academy #acWatchReport{min-height:44px;font-size:15px}
#academy .acTop,#academy .acFlex,#academy .acTabs{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
#academy .acTop{justify-content:space-between;letter-spacing:.14em;font-size:12px}
#academy .acTabs{border-bottom:1px solid #ffffff23;margin:10px 0 16px;gap:14px}
#academy .acTabs button,#academy #acClose{color:#abbacc;padding:8px 0;border:0;background:none;border-radius:0}
#academy .acTabs [aria-pressed=true]{color:#ffb17b;border-bottom:2px solid}
#academy .acFlex{margin:12px 0}
#academy .acFlex>*{flex:1;white-space:nowrap}
#academy select{display:block;width:100%;margin-top:4px}
#academy textarea{display:block;width:100%;resize:vertical;margin:8px 0;cursor:text}
#academy h2{position:static;font-size:21px;line-height:1.4;margin:6px 0 10px;color:#fff;letter-spacing:0}
#academy h3{font-size:15px;margin:15px 0 3px;color:#f7be96}
#academy small,#academy label{color:#9daec0;font-size:12px}
#academy p,#academy #acExtra{color:#c6d2df;font-size:14px;white-space:pre-line;overflow-wrap:anywhere;margin:8px 0 14px}
#academy #acExtra:empty,#academy #acResult:empty{display:none}
#academy #acResult{color:#ffd2a6}
#academy #acCoach{display:block;margin-top:8px}
#academy .acData,#academy #acPulse:not(:empty){background:#090e15;border:1px solid #ffffff19;color:#9be4e2;font-variant-numeric:tabular-nums;border-radius:9px;padding:11px 13px;margin:10px 0;line-height:1.85}
#academy #acPulse{display:grid;grid-template-columns:repeat(6,1fr);gap:10px 5px;text-align:center}
#academy #acPulse div{font-size:11px;color:#acb9c7}
#academy #acPulse b{display:block;color:#fff;font-size:12px}
#academy #acPulse i{display:block;height:26px;margin:4px auto;width:6px;background:#f6a66e;border-radius:3px}
#academy #acPulse [data-missing] i{background:transparent;border:1px dashed #8694a8}
#acEvidence{display:block;font-size:11px;color:#93d6d5}
@media(max-width:740px){#academy{inset:auto 0 8px;margin:auto;max-height:62dvh;padding:10px 14px 18px}#academy .acTabs{margin:0 0 9px}#academy h2{font-size:18px}#academy p{font-size:13px}}
`;
