// 可选工具：从 flagcdn.com 下载 data.js 中所有国家的 SVG 国旗。
// 日常使用网页不需要运行它，国旗文件已经放在 flags/ 目录中。
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
global.window = global;
require("../data.js");

// 本机如有失效的代理环境变量，会让下载请求被重置；这里只影响当前脚本。
for (const key of ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"]) {
  delete process.env[key];
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const flagsDir = join(root, "flags");
const force = process.argv.includes("--force");
const codes = [...new Set(window.FLAG_COUNTRIES.map((country) => country.code))];
const failures = [];
await mkdir(flagsDir, { recursive: true });

function isSvg(text) {
  return text.length > 50 && /^\s*(?:<\?xml[^>]*\?>\s*)?<svg[\s>]/.test(text) && text.trim().endsWith("</svg>");
}

async function hasValidFlag(code) {
  if (force) return false;
  try {
    return isSvg(await readFile(join(flagsDir, `${code}.svg`), "utf8"));
  } catch {
    return false;
  }
}

const queue = [];
for (const code of codes) {
  if (await hasValidFlag(code)) {
    continue;
  }
  queue.push(code);
}
console.log(`需要下载 ${queue.length} 面国旗。`);

async function download(code) {
  const url = `https://flagcdn.com/${code}.svg`;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const svg = await response.text();
      if (!isSvg(svg)) {
        throw new Error(`response is not a valid SVG (${svg.length} chars)`);
      }
      await writeFile(join(flagsDir, `${code}.svg`), svg, "utf8");
      return;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

async function worker() {
  while (queue.length > 0) {
    const code = queue.shift();
    try {
      await download(code);
      console.log(`✓ ${code}`);
    } catch (error) {
      failures.push({ code, message: error.message });
      console.error(`✗ ${code}: ${error.message}`);
    }
  }
}

await Promise.all(Array.from({ length: 6 }, () => worker()));
console.log(`\n现在共有 ${codes.length - failures.length} / ${codes.length} 面可用国旗。`);
if (failures.length > 0) {
  console.error(failures);
  process.exitCode = 1;
}
