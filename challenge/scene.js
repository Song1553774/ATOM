export async function prepareScene(frame, model, settle) {
  await settle(
    () =>
      frame.contentWindow.atomProbe &&
      frame.contentDocument.getElementById(
        model === "v12" ? "error" : "loading",
      )?.hidden,
  );
  const probe = frame.contentWindow.atomProbe;
  const doc = frame.contentDocument,
    style = doc.createElement("style");
  style.textContent =
    model === "v12"
      ? "body > :not(main),main > :not(#stage),#stage > :not(canvas,#comparisonLabels){display:none!important}html,body,main,#stage{min-height:0!important;min-width:0!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important;padding:0!important;display:block!important;transform:none!important}#stage canvas{width:100%!important;height:100%!important;inset:0!important;mask-image:none!important}#comparisonLabels{top:3%!important}@media(max-height:400px){#comparisonLabels{top:0!important}#comparisonLabels span{display:none!important}}"
      : "body > :not(#view){display:none!important}#view{inset:0!important;width:100%!important;height:100%!important}";
  doc.head.append(style);
  frame.contentWindow.dispatchEvent(new frame.contentWindow.Event("resize"));
  await settle();
  await settle();
  return probe;
}
