import { readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
const require = createRequire(import.meta.url);
const variants = ["tide", "folio", "relay"];
const read = file => readFile(join(dir, file), "utf8");
const escapeHTML = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function photos() {
  const files = (await readdir(join(dir, "media"))).filter(name => /\.jpg$/i.test(name))
    .sort().map(name => "media/" + name);
  if (!files.length) throw new Error("缺少 media 下的照片");
  for (const variant of variants) {
    for (const view of ["login", "chat"]) {
      for (const mode of ["light", "dark"]) files.push(`previews/${variant}-${view}-${mode}.jpg`);
    }
  }
  return Object.fromEntries(await Promise.all(files.map(async file => {
    const data = await readFile(join(dir, file));
    if (data[0] !== 0xff || data[1] !== 0xd8) throw new Error(`JPEG 文件无效：${file}`);
    return [file, "data:image/jpeg;base64," + data.toString("base64")];
  })));
}

async function notices() {
  const groups = new Map();
  for (const name of ["react", "react-dom", "scheduler", "lucide-react", "@fontsource-variable/manrope", "@fontsource-variable/fraunces"]) {
    const path = dirname(require.resolve(name + "/package.json"));
    const license = (await readFile(join(path, "LICENSE"), "utf8")).trim();
    groups.set(license, [...(groups.get(license) || []), name]);
  }
  const text = [await read("media/SOURCES.md"), "Whisper\n" + await read("../../../LICENSE")];
  for (const [license, names] of groups) text.push(names.join(" · ") + "\n\n" + license);
  return escapeHTML(text.join("\n\n"));
}

// These local shortcuts replace their own history entry and leave the previous page intact.
function shortcut(variant) {
  return `<!DOCTYPE html>
<html lang="zh-CN"><meta charset="utf-8"><title>Whisper · ${variant}</title>
<a href="./index.html#${variant}/login">打开 Whisper</a>
<script>location.replace("./index.html" + location.search + "#${variant}/login")</script></html>
`;
}

async function bundle() {
  if (!process.argv.includes("--from-source")) return Promise.all([read("offline/whisper.js"), read("offline/whisper.css")]);
  // A preview build can be checked independently while the main offline bundle is in use.
  const { build } = await import("vite");
  const result = await build({ root: dir, configLoader: "runner", build: { write: false } });
  const files = [result].flat().flatMap(chunk => chunk.output);
  return [files.find(file => file.fileName === "whisper.js").code, files.find(file => file.fileName === "whisper.css").source];
}

const [[js, css], assets, credits] = await Promise.all([bundle(), photos(), notices()]);
if (!js.includes("__WHISPER_ASSETS__")) throw new Error("请先运行 npm run build，确保图片映射已启用");
if ([...css.matchAll(/url\(\s*["']?([^"')]+)/gi)].some(match => !match[1].startsWith("data:"))
    || !css.includes("data:font/woff2;base64,")) throw new Error("样式表中的字体和图片需要完整内嵌");
if (/<\/style/i.test(css)) throw new Error("样式表含有内嵌样式结束标记");

const standalone = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Whisper · 设计实验室</title>
<style>
${css}
#credits{display:none}
#credits:target{display:block;position:fixed;inset:0;overflow:auto;padding:2rem max(1rem,calc((100% - 900px)/2));font:16px/1.65 system-ui,sans-serif}
#credits:target ~ #root{display:none}
#credits pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 monospace}
#credits a{text-decoration:underline}
</style>
</head>
<body>
<!-- 打开 Whisper.html#credits 可阅读本文件内的素材来源与许可。 -->
<main id="credits"><a href="#gallery">返回方案选择</a><h1>素材来源与许可</h1><pre>${credits}</pre></main>
<div id="root"></div>
<noscript>请启用 JavaScript 来体验 Whisper 原型。</noscript>
<script>window.__WHISPER_ASSETS__=${JSON.stringify(assets).replaceAll("<", "\\u003c")};</script>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>
`;

await writeFile(join(dir, "Whisper.html"), standalone);
for (const variant of variants) await writeFile(join(dir, variant + ".html"), shortcut(variant));
console.log(`已生成 Whisper.html（${Object.keys(assets).length} 张图片，${(Buffer.byteLength(standalone) / 1024 ** 2).toFixed(2)} MiB）和三个本地入口。`);
