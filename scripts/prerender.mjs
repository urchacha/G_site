/*
 * Copies the current site copy from Supabase into the HTML pages, so search
 * engines (especially Naver, which often does not run JavaScript) can read it.
 *
 *   node scripts/prerender.mjs
 *
 * Run it after editing copy in admin.html, then commit and push. The pages
 * still load the latest copy from Supabase at runtime (js/main.js replaces
 * what this script writes), so a stale snapshot only affects what crawlers see.
 *
 * It fills [data-bind], [data-bind-list] and [data-bind-news] elements and the
 * [data-mailto] link. Generated content sits between <!--pre--> and <!--/pre-->
 * so the script can be run again; an element whose content is anything else is
 * left alone and reported.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["index.html", "about.html", "products.html", "sitemap.html"];

const read = (f) => readFileSync(join(ROOT, f), "utf8");
const config = read("js/config.js");
const pick = (name) => (config.match(new RegExp(name + ':\\s*"([^"]+)"')) || [])[1];
const url = pick("supabaseUrl"), key = pick("supabaseKey"), table = pick("table") || "site_content";
const RICH_KEYS = JSON.parse(
  read("js/richtext.js").match(/RICH_KEYS\s*=\s*(\[[\s\S]*?\])/)[1].replace(/'/g, '"').replace(/,\s*\]/, "]"),
);

const res = await fetch(`${url}/rest/v1/${table}?select=key,value`, { headers: { apikey: key } });
if (!res.ok) throw new Error(`Supabase ${res.status}`);
const content = Object.fromEntries((await res.json()).map((r) => [r.key, r.value]));

const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* Rich values keep only <b> and <br> here; colours and sizes come back at runtime. */
function richHtml(value) {
  const s = String(value ?? "");
  if (!/[<&]/.test(s)) return esc(s).replace(/\n/g, "<br>");
  return s.split(/(<[^>]*>)/).map((part) => {
    if (!part.startsWith("<")) return esc(decode(part));
    const tag = part.toLowerCase().replace(/\s+/g, "");
    return tag === "<b>" || tag === "</b>" ? tag : /^<br\/?>$/.test(tag) ? "<br>" : "";
  }).join("");
}
const plain = (v) => decode(String(v ?? "").replace(/<[^>]*>/g, "")).trim();
const lookup = (path) => {
  const [k, i] = path.split(".");
  return i === undefined ? content[k] : (content[k] || [])[Number(i)];
};
const isRich = (path) => RICH_KEYS.includes(path.split(".")[0]);

function fill(kind, path) {
  if (kind === "-list") {
    return (content[path] || []).filter((t) => plain(t))
      .map((t) => `<p>${isRich(path) ? richHtml(t) : esc(t)}</p>`).join("");
  }
  if (kind === "-news") {
    return (content[path] || []).filter((n) => n && n.title && n.title.trim()).map((n) => {
      const link = (n.link || "").trim();
      const safe = link && !/^\s*(javascript|data|vbscript):/i.test(link);
      const ext = /^https?:\/\//i.test(link) ? ' target="_blank" rel="noopener"' : "";
      const inner = `<p class="news-row__title">${esc(n.title)}</p><p class="news-row__date">${esc(n.date || "")}</p>`;
      return safe ? `<a class="news-row news-row--link" href="${esc(link)}"${ext}>${inner}</a>`
        : `<div class="news-row">${inner}</div>`;
    }).join("");
  }
  const value = lookup(path);
  return isRich(path) ? richHtml(value) : esc(value ?? "");
}

const ELEMENT = /(<(\w+)\b([^>]*?)\bdata-bind(-list|-news)?="([^"]+)"([^>]*)>)(<!--pre-->[\s\S]*?<!--\/pre-->)?(<\/\2>)/g;

for (const page of PAGES) {
  let html = read(page);
  let filled = 0;
  html = html.replace(ELEMENT, (m, open, tag, before, kind = "", path, after, _old, close) => {
    filled++;
    let openTag = open;
    if (/\bdata-hide-empty\b/.test(open)) {
      openTag = openTag.replace(/\s+hidden(?=[\s>])/, "");
      if (!plain(lookup(path))) openTag = openTag.replace(/>$/, " hidden>");
    }
    return `${openTag}<!--pre-->${fill(kind, path)}<!--/pre-->${close}`;
  });
  html = html.replace(/href="[^"]*"(\s+data-mailto)/g, `href="mailto:${esc(content.email || "")}"$1`);
  const total = (html.match(/\bdata-bind(-list|-news)?="/g) || []).length;
  writeFileSync(join(ROOT, page), html);
  console.log(`${page}: ${filled}/${total} filled${filled < total ? "  ← some elements were skipped" : ""}`);
}
