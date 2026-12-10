import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplet,
  History,
  Info,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { formatRu, isValidISODate, todayISO } from "../lib/dates";

import {
  checkInterval,
  minNextDate,
  RULE_SOURCES,
  TYPE_LABELS,
  type DonationType,
} from "../lib/donationRules";
import {
  loadDonations,
  loadPlan,
  newId,
  saveDonations,
  savePlan,
  type PastDonation,
  type PlannedDonation,
} from "../lib/donationHistory";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MONTHS = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

const DISCLAIMER =
  "Расчет носит справочный характер и не является медицинским допуском. Возможность донации определяется медицинским работником";

type CalendarCell = { iso: string; inMonth: boolean } | null;

function buildMonth(year: number, month: number): CalendarCell[] {
  const first = new Date(Date.UTC(year, month, 1));
  const shift = (first.getUTCDay() + 6) % 7; // Пн = 0
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: CalendarCell[] = Array(shift).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ iso: `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, inMonth: true });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const TYPE_DOT: Record<DonationType, string> = {
  whole: "bg-rose-500",
  plasma: "bg-sky-500",
};

const TYPE_BADGE: Record<DonationType, string> = {
  whole: "bg-rose-50 text-rose-700 border-rose-200",
  plasma: "bg-sky-50 text-sky-700 border-sky-200",
};

export default function CalendarView() {
  const [donations, setDonations] = useState<PastDonation[]>([]);
  const [plan, setPlan] = useState<PlannedDonation | null>(null);
  const [viewYear, setViewYear] = useState(() => {
    const t = todayISO();
    return Number(t.slice(0, 4));
  });
  const [viewMonth, setViewMonth] = useState(() => Number(todayISO().slice(5, 7)) - 1);

  const [formType, setFormType] = useState<DonationType>("whole");
  const [formDate, setFormDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [planType, setPlanType] = useState<DonationType>("whole");
  const [planDate, setPlanDate] = useState("");
  const [planMessage, setPlanMessage] = useState<{ kind: "ok" | "warn"; text: string } | null>(null);

  useEffect(() => {
    setDonations(loadDonations());
    setPlan(loadPlan());
  }, []);

  const today = todayISO();

  const sortedHistory = useMemo(
    () => [...donations].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)),
    [donations],
  );

  const referenceMinDate = useMemo(() => minNextDate(donations, planType), [donations, planType]);

  const cells = useMemo(() => buildMonth(viewYear, viewMonth), [viewYear, viewMonth]);

  const donationsByDate = useMemo(() => {
    const map = new Map<string, PastDonation[]>();
    for (const d of donations) {
      const arr = map.get(d.date) ?? [];
      arr.push(d);
      map.set(d.date, arr);
    }
    return map;
  }, [donations]);

  function shiftMonth(delta: number) {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewMonth(m);
    setViewYear(y);
  }

  function addDonation() {
    setFormError(null);
    if (!formDate) {
      setFormError("Укажите дату донации");
      return;
    }
    if (!isValidISODate(formDate)) {
      setFormError("Некорректная дата");
      return;
    }
    if (formDate > today) {
      setFormError("Дата донации не может быть в будущем — здесь фиксируются только прошедшие процедуры");
      return;
    }
    const next = [...donations, { id: newId(), date: formDate, type: formType }];
    next.sort((a, b) => a.date.localeCompare(b.date));
    setDonations(next);
    saveDonations(next);
    setFormDate("");
  }

  function deleteDonation(id: string) {
    const next = donations.filter((d) => d.id !== id);
    setDonations(next);
    saveDonations(next);
    setConfirmDeleteId(null);
    // План мог стать некорректным без этой записи — просто оставляем его,
    // но сообщение планирования сбрасываем, чтобы не показывать устаревший вывод.
    setPlanMessage(null);
  }

  function schedule() {
    setPlanMessage(null);
    if (!planDate) {
      setPlanMessage({ kind: "warn", text: "Укажите желаемую дату донации" });
      return;
    }
    if (!isValidISODate(planDate)) {
      setPlanMessage({ kind: "warn", text: "Некорректная дата" });
      return;
    }
    if (planDate < today) {
      setPlanMessage({ kind: "warn", text: "Нельзя запланировать донацию на прошедшую дату. Выберите сегодня или более поздний день." });
      return;
    }
    if (donations.length === 0) {
      setPlanMessage({
        kind: "warn",
        text: "История пуста — справочную минимальную дату определить не из чего. Сначала добавьте предыдущую донацию в историю.",
      });
      return;
    }
    const result = checkInterval(donations, planType, planDate);
    if (!result.ok) {
      const v = result.violation;
      setPlanMessage({
        kind: "warn",
        text:
          `Интервал нарушен: после ${TYPE_LABELS[v.fromType].toLowerCase()} от ${formatRu(v.fromDate)} ` +
          `должно пройти не менее ${v.requiredDays} календарных дней. ` +
          `Минимальная дата для выбранного вида: ${formatRu(result.minDate)}. План не сохранён как корректный.`,
      });
      return;
    }
    const nextPlan: PlannedDonation = { id: newId(), date: planDate, type: planType };
    setPlan(nextPlan);
    savePlan(nextPlan);
    setPlanMessage({
      kind: "ok",
      text: `План сохранён: ${TYPE_LABELS[planType].toLowerCase()} — ${formatRu(planDate)}.`,
    });
  }

  function removePlan() {
    setPlan(null);
    savePlan(null);
    setPlanMessage(null);
  }

  // План мог потерять актуальность (дата прошла) — показываем как есть, без автопереноса.
  const plannedView = plan;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600">
            <CalendarDays className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-tight">Мой календарь</h1>
            <p className="text-sm text-slate-500">
              История донаций и справочное планирование следующей процедуры
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <Droplet className="h-4 w-4" />
          История хранится только в этом браузере
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Календарная сетка */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {MONTHS[viewMonth]} {viewYear}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => shiftMonth(-1)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => shiftMonth(1)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
                aria-label="Следующий месяц"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">{w}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell, i) => {
              if (!cell) return <div key={i} className="aspect-square rounded-lg" />;
              const dayDonations = donationsByDate.get(cell.iso) ?? [];
              const isPlanned = plannedView?.date === cell.iso;
              const isToday = cell.iso === today;
              return (
                <div
                  key={cell.iso}
                  className={`flex aspect-square flex-col items-center justify-center rounded-lg border text-sm transition ${
                    cell.inMonth ? "" : "opacity-30"
                  } ${
                    isPlanned
                      ? "border-sky-400 bg-sky-50 font-semibold text-sky-800"
                      : dayDonations.length > 0
                        ? "border-rose-300 bg-rose-50 font-semibold text-rose-800"
                        : isToday
                          ? "border-slate-300 bg-slate-50"
                          : "border-slate-100"
                  }`}
                  title={dayDonations.map((d) => TYPE_LABELS[d.type]).join(", ")}
                >
                  <span>{Number(cell.iso.slice(8, 10))}</span>
                  <span className="mt-0.5 flex gap-0.5">
                    {dayDonations.map((d) => (
                      <span key={d.id} className={`h-1.5 w-1.5 rounded-full ${TYPE_DOT[d.type]}`} />
                    ))}
                    {isPlanned && <span className="h-1.5 w-1.5 rounded-full bg-sky-400 ring-1 ring-sky-500" />}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> прошедшая донация
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-500" /> плазма
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full border border-sky-600 bg-sky-300" /> запланировано
            </span>
          </div>
        </section>

        {/* Планирование */}
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold">Планирование следующей донации</h2>
            <label className="mt-4 block text-sm text-slate-600">
              Вид донации
              <select
                value={planType}
                onChange={(e) => {
                  setPlanType(e.target.value as DonationType);
                  setPlanMessage(null);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              >
                <option value="whole">{TYPE_LABELS.whole}</option>
                <option value="plasma">{TYPE_LABELS.plasma}</option>
              </select>
            </label>

            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
              {referenceMinDate ? (
                <p className="text-slate-700">
                  Справочная минимальная дата по истории:{" "}
                  <span className="font-semibold">{formatRu(referenceMinDate)}</span>
                </p>
              ) : (
                <p className="text-amber-700">
                  История пуста — справочную дату определить не из чего. Добавьте предыдущую донацию.
                </p>
              )}
            </div>

            <label className="mt-3 block text-sm text-slate-600">
              Желаемая дата
              <input
                type="date"
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              />
            </label>

            <button
              onClick={schedule}
              className="mt-4 w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-sky-700"
            >
              Запланировать
            </button>

            {planMessage && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-sm ${
                  planMessage.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {planMessage.kind === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{planMessage.text}</span>
              </div>
            )}

            {plannedView && (
              <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Текущий план: {TYPE_LABELS[plannedView.type].toLowerCase()} —{" "}
                    <span className="font-semibold">{formatRu(plannedView.date)}</span>
                  </span>
                  <button
                    onClick={removePlan}
                    className="text-xs font-medium text-sky-700 hover:underline"
                  >
                    Отменить план
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div className="space-y-2">
                <p>{DISCLAIMER}</p>
                <p>Календарь проверяет только минимальные интервалы; годовые ограничения и индивидуальные противопоказания не учитываются.</p>
                <div>
                  <p className="font-medium text-slate-600">Нормативные источники:</p>
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {RULE_SOURCES.map((s) => (
                      <li key={s.title}>
                        {s.title} — {s.period}.
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Добавление донации */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">Добавить донацию</h2>
          <p className="mt-1 text-sm text-slate-500">
            Фиксация уже прошедшей процедуры
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-600">
              Дата донации
              <input
                type="date"
                value={formDate}
                max={today}
                onChange={(e) => setFormDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              />
            </label>
            <label className="block text-sm text-slate-600">
              Вид
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as DonationType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              >
                <option value="whole">{TYPE_LABELS.whole}</option>
                <option value="plasma">{TYPE_LABELS.plasma}</option>
              </select>
            </label>
          </div>
          {formError && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}
          <button
            onClick={addDonation}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-rose-700"
          >
            <Plus className="h-4 w-4" />
            Добавить донацию
          </button>
        </section>

        {/* История */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold">
              <History className="h-4 w-4 text-slate-400" />
              История донаций
            </h2>
            <span className="text-xs text-slate-400">по убыванию даты</span>
          </div>
          {sortedHistory.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              История пуста. Добавьте прошедшую донацию, чтобы появился справочный расчет интервалов.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {sortedHistory.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{formatRu(d.date)}</span>
                    <span
                      className={`ml-2 inline-block rounded-full border px-2 py-0.5 text-xs ${TYPE_BADGE[d.type]}`}
                    >
                      {TYPE_LABELS[d.type]}
                    </span>
                  </div>
                  {confirmDeleteId === d.id ? (
                    <span className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">Удалить?</span>
                      <button
                        onClick={() => deleteDonation(d.id)}
                        className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700"
                      >
                        Да
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md border border-slate-300 px-2 py-1 text-slate-600 hover:bg-slate-50"
                      >
                        Нет
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(d.id)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      aria-label="Удалить запись"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-slate-400">{DISCLAIMER}</p>
        </section>
      </div>
    </div>
  );
}
