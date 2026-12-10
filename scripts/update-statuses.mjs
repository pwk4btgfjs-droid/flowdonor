/**
 * FlowDonor: публичные статусы донорских светофоров -> public/data/statuses.json
 * Node 22+, без токенов, секретов и облачной БД. Никаких вымышленных значений.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve, dirname } from "node:path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = resolve(ROOT, "public/data/statuses.json");
const GROUPS = ["0(I)", "A(II)", "B(III)", "AB(IV)"];
const RHS = ["Rh+", "Rh-"];
const CENTERS = {
  sklif: { url: "https://sklif.mos.ru/donation/krov/", name: "НИИ им. Склифосовского" },
  fmba: { url: "https://bloodfmba.ru/", name: "Центр крови ФМБА России" },
};
const originalLabel = {
  sklif: { urgent: "Настоятельно просим сдать кровь", need: "Ждем визита к нам", sufficient: "Достаточное количество компонентов" },
  fmba: { urgent: "Повышенная потребность в крови данной группы", need: "Присутствует потребность в крови данной группы", sufficient: "Достаточный запас крови данной группы", no_urgent: "Нет экстренной потребности" },
};
const COLOR_CODES = { red: "urgent", yellow: "need", green: "sufficient", white: "no_urgent" };
const key = (group, rh) => `${group} ${rh}`;
function textOnly(s) { return s.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/g, " ").trim(); }
function groupName(s) {
  const normalized = textOnly(s).toUpperCase().replace(/\s+/g, "").replace(/^O\(I\)/, "0(I)");
  return GROUPS.includes(normalized) ? normalized : null;
}
function groupsFrom(map, centerId) {
  return GROUPS.flatMap(g => RHS.map(rh => {
    const id = key(g, rh);
    const { color, css } = map.get(id) ?? {};
    const code = COLOR_CODES[color] ?? "unknown";
    return { group: id, statusCode: code, statusLabel: originalLabel[centerId][code] ?? "Не удалось определить", rawCssClass: css ?? null };
  }));
}
export function parseFmba(html) {
  const map = new Map();
  const blocks = html.match(/<div\s+class=["'][^"']*\bdonor-light__block\b[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi) ?? [];
  // Фрагмент из оригинального HTML: один контейнер, три div: группа, Rh+, Rh-.
  const re = /<div\s+class=["']donor-light__block["'][^>]*>\s*<div\s+class=["']donor-light__box\s+([a-z]+)["'][^>]*>([^<]*)<\/div>\s*<div\s+class=["']donor-light__box\s+([a-z]+)["'][^>]*>([^<]*)<\/div>\s*<div\s+class=["']donor-light__box\s+([a-z]+)["'][^>]*>([^<]*)<\/div>\s*<\/div>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const name = groupName(m[2]);
    const plus = textOnly(m[4]);
    const minus = textOnly(m[6]);
    if (!name || plus !== "Rh+" || !/^Rh[-−]$/.test(minus)) continue;
    map.set(key(name, "Rh+"), { color: m[3].toLowerCase(), css: `donor-light__box ${m[3]}` });
    map.set(key(name, "Rh-"), { color: m[5].toLowerCase(), css: `donor-light__box ${m[5]}` });
  }
  void blocks;
  return groupsFrom(map, "fmba");
}
export function parseSklif(html) {
  const map = new Map();
  for (const group of GROUPS) {
    const escaped = group.replace(/([()[\]])/g, "\\$1");
    for (const rh of RHS) {
      const escapedRh = rh.replace(/[+\-]/g, "\\$&");
      const re = new RegExp(`${escaped}\\s*</div>\\s*<div\\s+class=["']title title__primary title__h4 (bloodGroups__rh-(?:red|yellow|green))["']>\\s*${escapedRh}\\s*</div>`, "i");
      const m = re.exec(html);
      if (m) map.set(key(group, rh), { color: m[1].slice("bloodGroups__rh-".length), css: m[1] });
    }
  }
  return groupsFrom(map, "sklif");
}
export function validateResults(results) {
  return results.length === 8 && results.every(r => r.statusCode !== "unknown") && new Set(results.map(r => r.group)).size === 8;
}
async function fetchHtml(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "Accept": "text/html,application/xhtml+xml", "Accept-Language": "ru-RU,ru;q=0.9" },
    });
    if (!response.ok) throw new Error(`Источник вернул HTTP ${response.status}`);
    return { html: await response.text(), status: response.status };
  } finally { clearTimeout(timeout); }
}
export async function collect(prev, load = fetchHtml) {
  const result = { schemaVersion: 1, generatedAt: new Date().toISOString(), centers: { ...prev.centers } };
  for (const [id, source] of Object.entries(CENTERS)) {
    const old = prev.centers?.[id] ?? {};
    const checkedAt = new Date().toISOString();
    try {
      const response = await load(source.url);
      const groups = id === "sklif" ? parseSklif(response.html) : parseFmba(response.html);
      if (!validateResults(groups)) throw new Error(`Получено ${groups.filter(r=>r.statusCode!=="unknown").length} из 8 статусов: данные не опубликованы как достоверные`);
      result.centers[id] = {
        id, sourceUrl: source.url, checkedAt, lastSuccessAt: checkedAt,
        // Не подменяем дату публикации датой сканирования или изменением страницы.
        sourceUpdateDate: null, httpStatus: response.status,
        error: null, groupResults: groups,
      };
      process.stdout.write(`${source.name}: проверено 8/8\n`);
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      result.centers[id] = {
        id, sourceUrl: source.url, checkedAt,
        lastSuccessAt: old.lastSuccessAt ?? null,
        sourceUpdateDate: old.sourceUpdateDate ?? null,
        httpStatus: null, error,
        // Не стираем последнюю успешную публикацию при временном сбое.
        groupResults: Array.isArray(old.groupResults) ? old.groupResults : [],
      };
      process.stderr.write(`${source.name}: ${error}\n`);
    }
  }
  return result;
}
export async function run() {
  const previous = JSON.parse(await readFile(TARGET, "utf8"));
  const next = await collect(previous);
  await writeFile(TARGET, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  run().catch(e => { console.error(e); process.exitCode = 1; });
}
