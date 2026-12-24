import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 把 dist/ 合成一个双击就能玩的 HTML：脚本、样式、字体全部内联，许可原文附在文件末尾。
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = `${root}/dist`;
const out = resolve(process.argv[2] ?? `${dist}/深洞余火.html`);
const read = (path: string) => readFileSync(path, "utf8");
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

function asset(suffix: string): string {
  const found = readdirSync(`${dist}/assets`).filter((name) => name.endsWith(suffix));
  if (found.length !== 1) throw new Error(`dist/assets 里应当正好有一个 ${suffix}，实际有 ${found.length} 个`);
  return `${dist}/assets/${found[0]}`;
}

/** 必须正好替换一处；构建产物的格式变了就报错，不悄悄产出坏文件。 */
function swap(text: string, pattern: RegExp, to: string): string {
  const count = [...text.matchAll(new RegExp(pattern, "g"))].length;
  if (count !== 1) throw new Error(`${pattern} 应当正好匹配一次，实际 ${count} 次`);
  return text.replace(pattern, () => to);
}

const font = readFileSync(asset(".woff2")).toString("base64");
const css = swap(
  read(asset(".css")),
  /src:url\([^)]*\.woff2\)\s*format\(["']?woff2["']?\),\s*url\([^)]*\.woff\)\s*format\(["']?woff["']?\)/,
  `src:url(data:font/woff2;base64,${font}) format("woff2")`,
);
const js = read(asset(".js"));
if (/<\/script|<!--/i.test(js) || /<\/style/i.test(css)) throw new Error("内联内容会提前结束标签");

const commit = git("rev-parse", "HEAD") + (git("status", "--porcelain", "--", root) ? "（另有未提交的改动）" : "");
const licenses = [
  `深洞余火，单文件离线版。构建自 gaoweiblue-source/skill_lab 提交 ${commit}。`,
  `字体 Fusion Pixel 12px Proportional SC（https://github.com/TakWolf/fusion-pixel-font）\n\n${read(`${dist}/fusion-pixel-font-OFL.txt`).trim()}`,
  ...["react", "react-dom", "scheduler", "zustand"].map((name) => `${name}\n\n${read(`${root}/node_modules/${name}/LICENSE`).trim()}`),
].join(`\n\n${"=".repeat(60)}\n\n`);
if (/--!?>/.test(licenses)) throw new Error("许可文本会提前结束注释");

let html = read(`${dist}/index.html`);
html = swap(html, /<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/, `<script type="module">${js}</script>`);
html = swap(html, /<link rel="stylesheet"[^>]*>/, `<style>${css}</style>`);
html = swap(html, /<\/body>/, `<!--\n${licenses}\n-->\n  </body>`);
writeFileSync(out, html);
console.log(`${out}（${(Buffer.byteLength(html) / 1024).toFixed(0)} KB）`);
