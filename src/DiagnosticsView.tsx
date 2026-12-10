import { useEffect, useState } from "react";
import { AlertCircle, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { BLOOD_GROUPS, CENTERS, STATUS_CLASSES, STATUS_LABELS } from "./lib/centers";
import type { CenterCheck, StatusSnapshot } from "./lib/centers";

function format(value: string | null): string {
  if (!value) return "не указана";
  const d = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  return isNaN(d.getTime()) ? "не указана" : d.toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: value.length > 10 ? "short" : undefined, timeZone: "Europe/Moscow" });
}
function Report({ source }: { source: CenterCheck }) {
  const center = CENTERS.find(c => c.id === source.id);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">{center?.name ?? source.id}</h2>
      <p className="mt-1 text-xs text-slate-500">Последняя попытка: {format(source.checkedAt)}; последняя успешная: {format(source.lastSuccessAt)}.</p>
      <p className="mt-1 text-xs text-slate-500">Дата обновления центром: {format(source.sourceUpdateDate)}</p>
      {source.error && <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle className="h-4 w-4 shrink-0"/>{source.error}</p>}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {BLOOD_GROUPS.map(group => {
          const item = source.groupResults.find(r => r.group === group);
          const code = item?.statusCode ?? "unknown";
          return <div key={group} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2 text-xs"><span className="font-medium">{group}</span><span className={`rounded-full border px-2 py-1 text-right ${STATUS_CLASSES[code]}`}>{item?.statusLabel ?? STATUS_LABELS.unknown}</span></div>;
        })}
      </div>
      <a className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-rose-700 hover:underline" href={center?.sourceUrl ?? source.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4"/>Официальный источник</a>
    </div>
  );
}
export default function DiagnosticsView() {
  const [snapshot, setSnapshot] = useState<StatusSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/statuses.json?ts=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSnapshot(await res.json() as StatusSnapshot);
      setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось получить JSON"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold">Техническая диагностика</h1><p className="mt-1 text-sm text-slate-500">Отчет о последних автоматических проверках источников</p></div>
        <button type="button" disabled={loading} onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Перечитать отчет</button>
      </div>
      <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600"><ShieldCheck className="h-4 w-4 shrink-0 text-rose-600"/>Данные обновляет GitHub Actions по расписанию. Эта кнопка не обращается к больницам, а только открывает последний сохраненный отчет.</p>
      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Ошибка: {error}</p>}
      {snapshot && <>
        <p className="text-sm text-slate-600">Последний запуск обновления: {format(snapshot.generatedAt)}</p>
        <div className="grid gap-4 lg:grid-cols-2">{CENTERS.map(c => <Report key={c.id} source={snapshot.centers[c.id]}/>)}</div>
      </>}
    </div>
  );
}
