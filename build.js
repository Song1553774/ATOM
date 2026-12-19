import { build } from "esbuild";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const result = await build({
  entryPoints: ["app.js"],
  bundle: true,
  loader: { ".hdr": "binary" },
  minify: true,
  write: false,
});
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/ATOM-V12.html",
  read("index.html")
    .replace("CSS_HERE", () => read("style.css"))
    .replace(
      "JS_HERE",
      () =>
        result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
        "\n/*\n" +
        read("node_modules/three/LICENSE") +
        "\n*/\n",
    ),
);
