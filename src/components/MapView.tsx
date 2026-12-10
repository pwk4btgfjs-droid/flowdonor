import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarClock, ExternalLink, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import MapTiles from "./MapTiles";
import { BLOOD_GROUPS, CENTERS, STATUS_CLASSES, STATUS_LABELS } from "../lib/centers";
import type { BloodGroup, Center, CenterCheck, CenterId, StatusSnapshot, StatusCode } from "../lib/centers";

function formatDate(value: string | null, withTime = false): string {
  if (!value) return "не указана";
  const d = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  if (!Number.isFinite(d.getTime())) return "не указана";
  return withTime ? d.toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Moscow" })
    : d.toLocaleDateString("ru-RU", { dateStyle: "medium", timeZone: "UTC" });
}
function LastCheck({ data }: { data: CenterCheck | null }) {
  if (!data) return <p className="text-xs text-slate-500">Проверка источника еще не выполнена.</p>;
  const lastSuccess = data.lastSuccessAt ? Date.parse(data.lastSuccessAt) : NaN;
  const hoursSinceCheck = Number.isFinite(lastSuccess) ? (Date.now() - lastSuccess) / 3_600_000 : Infinity;
  // Возраст последней успешной проверки не равен дате обновления информации самим центром.
  const checkIsOld = hoursSinceCheck > 72;
  return (
    <div className="mt-3 space-y-1 text-xs text-slate-500">
      <p>Публикация центра: <strong className="text-slate-700">{formatDate(data.sourceUpdateDate)}</strong></p>
      <p>Последняя успешная проверка FlowDonor: <strong className="text-slate-700">{formatDate(data.lastSuccessAt, true)}</strong></p>
      <p>Последняя попытка проверки: {formatDate(data.checkedAt, true)}</p>
      {checkIsOld && <p className="text-amber-700">Последняя успешная проверка FlowDonor была более 72 часов назад (или ее дата неизвестна). Статус мог измениться: уточните информацию на официальном сайте центра.</p>}
      {data.error && <p className="text-amber-700">Источник недоступен или не разобран: {data.error}. Последние сохраненные сведения могут отличаться от текущих.</p>}
    </div>
  );
}
function selectedStatus(data: CenterCheck | null, blood: BloodGroup): { code: StatusCode; label: string } {
  const entry = data?.groupResults.find(row => row.group === blood);
  return entry ? { code: entry.statusCode, label: entry.statusLabel } : { code: "unknown", label: STATUS_LABELS.unknown };
}
function CenterCard({ center, data, group, highlighted, onSelect }: {
  center: Center;
  data: CenterCheck | null;
  group: BloodGroup;
  highlighted: boolean;
  onSelect: () => void;
}) {
  const status = selectedStatus(data, group);
  return (
    <article className={`rounded-2xl border bg-white p-5 transition ${highlighted ? "border-rose-300 ring-2 ring-rose-100" : "border-slate-200"}`}>
      <button onClick={onSelect} type="button" className="text-left text-base font-semibold hover:text-rose-700">{center.name}</button>
      <p className="mt-1 flex items-start gap-1 text-sm text-slate-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0"/>{center.address}</p>
      <div className={`mt-3 inline-flex max-w-full items-center rounded-full border px-3 py-1 text-xs font-medium ${STATUS_CLASSES[status.code]}`}>{status.label}</div>
      <p className="mt-2 text-xs text-slate-500">Последний опубликованный статус для {group}. Не является подтверждением приема донора.</p>
      <LastCheck data={data}/>
      {center.locationNote && <p className="mt-2 text-xs text-amber-700">{center.locationNote}</p>}
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <a href={center.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-rose-700 hover:underline"><ExternalLink className="h-4 w-4"/>Официальный светофор</a>
        <a href={`https://www.openstreetmap.org/?mlat=${center.lat}&mlon=${center.lon}#map=16/${center.lat}/${center.lon}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-slate-600 hover:underline">На карте OSM</a>
      </div>
    </article>
  );
}
export default function MapView() {
  const [blood, setBlood] = useState<BloodGroup>("A(II) Rh+");
  const [selected, setSelected] = useState<CenterId | null>("sklif");
  const [snapshot, setSnapshot] = useState<StatusSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [onlyNeed, setOnlyNeed] = useState(false);
  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/statuses.json?ts=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: unknown = await res.json();
      if (typeof json !== "object" || json === null || !("centers" in json)) throw new Error("Некорректный файл данных");
      setSnapshot(json as StatusSnapshot);
    } catch (e) {
      setSnapshot(null);
      setError(e instanceof Error ? e.message : "Не удалось получить данные");
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const displayed = useMemo(() => {
    if (!onlyNeed) return CENTERS;
    return CENTERS.filter(c => {
      const status = selectedStatus(snapshot?.centers[c.id] ?? null, blood).code;
      return status === "urgent" || status === "need";
    });
  }, [onlyNeed, snapshot, blood]);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Карта донорских центров Москвы</h1>
        <p className="mt-1 text-sm text-slate-500">Потребность в крови по последним опубликованным сведениям. Источник и даты доступны в каждой карточке.</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-4">
          <label className="block min-w-48 flex-1 text-sm font-medium text-slate-700">Группа крови
            <select className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2" value={blood} onChange={e => setBlood(e.target.value as BloodGroup)}>
              {BLOOD_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
            <input type="checkbox" checked={onlyNeed} onChange={e => setOnlyNeed(e.target.checked)} className="accent-rose-600" />Только с опубликованной потребностью
          </label>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Обновить отображение</button>
        </div>
        <p className="mt-2 text-xs text-slate-500">«Обновить отображение» перечитывает сохраненные данные, но не запускает сбор информации с сайтов центров.</p>
      </div>
      {error && <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><AlertCircle className="h-4 w-4 shrink-0"/>Не удалось загрузить сохраненные статусы: {error}. Проверьте первоисточники.</div>}
      {!error && snapshot && !snapshot.generatedAt && <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><CalendarClock className="h-4 w-4 shrink-0"/>Автоматическое обновление еще не запускалось. Статусы не подставляются из демонстрационных данных.</div>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(290px,1fr)]">
        <MapTiles centers={displayed} selected={selected} onSelect={setSelected}/>
        <div className="max-h-[440px] space-y-3 overflow-y-auto pr-1">
          {displayed.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">По выбранной группе нет центров с подтвержденным опубликованным статусом потребности. Это не означает, что потребность отсутствует. Снимите фильтр или проверьте официальные сайты.</div>}
          {displayed.map(c => <CenterCard key={c.id} center={c} group={blood} data={snapshot?.centers[c.id] ?? null} highlighted={selected === c.id} onSelect={() => setSelected(c.id)}/>)}
        </div>
      </div>
      <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600"><ShieldCheck className="h-4 w-4 shrink-0 text-rose-600"/>FlowDonor не определяет, подходит ли человеку донация. Потребность может измениться между публикациями. Перед посещением необходимо проверить официальные условия приема и информацию учреждения. Сервис предназначен для совершеннолетних пользователей.</p>
    </div>
  );
}
