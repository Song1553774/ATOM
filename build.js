import { dial, notebook, iconCSS } from "./ui/icons.js";
import { build, transformSync } from "esbuild";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const homeCSS=read("home-tutor.css")+read("demo.css")+read("tutor-atlas.css")+read("analysis.css");
const controls = (sheet) => "\n" + transformSync(
  iconCSS() + read("ui/controls.css") + read("ui/" + sheet + ".css"),
  { loader: "css", minify: true }
).code;
const storeLicense = "\n/* idb-keyval\n"+read("node_modules/idb-keyval/LICENCE")+"\n*/\n";
const result = await build({
  entryPoints: ["app.js"],
  bundle: true,
  loader: { ".hdr": "binary" },
  minify: true,
  write: false,
});
mkdirSync("dist", { recursive: true });
const watch = await build({
  entryPoints: ["watch/main.js"],
  bundle: true,
  loader: { ".hdr": "binary" },
  minify: true,
  write: false,
});
writeFileSync(
  "dist/ATOM-M01.html",
  read("watch/index.html")
    .replace("CSS_HERE", () => read("watch/style.css") + homeCSS + controls("models"))
    .replace("DIAL_SVG", () => dial)
    .replace(
      "JS_HERE",
      () =>
        watch.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") + storeLicense +
        "\n/*\n" +
        read("node_modules/three/LICENSE") +
        "\n*/\n",
    ),
);
writeFileSync(
  "dist/ATOM-V12.html",
  read("index.html")
    .replace("CSS_HERE", () => read("style.css") + homeCSS + read("stroke.css") + controls("models"))
    .replace("DIAL_SVG", () => dial)
    .replace(
      "JS_HERE",
      () =>
        result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") + storeLicense +
        "\n/*\n" +
        read("node_modules/three/LICENSE") +
        "\n*/\n",
    ),
);

// The online gallery uses existing same-origin routes. The portable version
// embeds both documents, but mounts only the selected one.
const clip = (key) =>
  readFileSync("assets/" + key + ".mp4").toString("base64");
const plate = (key) =>
  "data:image/webp;base64," +
  readFileSync("assets/" + key + ".webp").toString("base64");
const challenge = await build({
  entryPoints: ["challenge/view.js"], bundle: true, minify: true, write: false,
});
const account = await build({
  entryPoints: ["account.js"], bundle:true, minify:true, write:false,
});
const archive = await build({
  entryPoints: ["report-gallery.js"], bundle: true, minify: true, write: false,
});
const gallery = read("gallery.html")
  .replace("/*GALLERY_STYLE*/", () => read("gallery.css") + "\n" + read("challenge/view.css") + "\n" + read("challenge/lab.css") + "\n" + read("challenge/physics.css") + "\n" + read("challenge/entry-guide.css") + "\n" + read("analysis.css") + controls("laboratory"))
  .replaceAll("DIAL_SVG", () => dial)
  .replace("NOTEBOOK_SVG", () => notebook)
  .replace("/*GALLERY_SCRIPT*/", () => [read("gallery.js"), challenge.outputFiles[0].text, archive.outputFiles[0].text]
    .join("\n;").replace(/<\/script/gi, "<\\/script") + storeLicense)
  .replace("FILM_HERE", () => clip("twelve"))
  .replace("TO_M01", () => clip("to-m01"))
  .replace("TO_V12", () => clip("to-v12"))
  .replace("V12_PLATE", () => plate("v12"))
  .replace("M01_PLATE", () => plate("m01"));
writeFileSync(
  "dist/ATOM-online.html",
  gallery.replace("GALLERY_PAGES", "null")
    .replace("</style>", () => read("account.css") + "</style>")
    .replace("<!--ACCOUNT_BUTTON-->", '<button id="accountButton" type="button" aria-haspopup="dialog"><span>登录</span></button>')
    .replace("<!--ACCOUNT_PANEL-->", () => read("account.html") + "<script>" + account.outputFiles[0].text + "</script>"),
);
const pages = {
  v12: read("dist/ATOM-V12.html"),
  m01: read("dist/ATOM-M01.html"),
};
writeFileSync(
  "dist/ATOM.html",
  gallery.replace("GALLERY_PAGES", () =>
    JSON.stringify(pages).replace(/</g, "\\u003c"),
  ),
);
