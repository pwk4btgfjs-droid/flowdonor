/*
 * Нормативные минимальные интервалы между донациями (календарные дни).
 * Модуль изолирован, чтобы обновлять правила без переработки интерфейса.
 */

import { addDays } from "./dates";

export type DonationType = "whole" | "plasma";

// Предыдущая донация -> следующая донация: минимальный интервал в календарных днях.
export const INTERVAL_DAYS: Record<DonationType, Record<DonationType, number>> = {
  whole: { whole: 60, plasma: 30 },
  plasma: { whole: 14, plasma: 14 },
};

export const TYPE_LABELS: Record<DonationType, string> = {
  whole: "Цельная кровь",
  plasma: "Плазма",
};

export const RULE_SOURCES = [
  {
    title: "Приказ Минздрава РФ № 1166н от 28.10.2020, приложение № 7",
    period: "действует до 01.01.2027",
  },
  {
    title: "Приказ Минздрава РФ № 215н от 27.03.2026, приложение № 7",
    period: "вступает в силу 01.01.2027",
  },
];

export type IntervalViolation = {
  fromDate: string;
  fromType: DonationType;
  requiredDays: number;
};

export type IntervalResult =
  | { ok: true; minDate: string }
  | { ok: false; minDate: string; violation: IntervalViolation };

// Учитываются ВСЕ прошедшие донации: ограничение — самое строгее из всех.
export function minNextDate(history: { date: string; type: DonationType }[], nextType: DonationType): string | null {
  if (history.length === 0) return null;
  let max = "";
  for (const d of history) {
    const candidate = addDays(d.date, INTERVAL_DAYS[d.type][nextType]);
    if (candidate > max) max = candidate;
  }
  return max;
}

export function checkInterval(
  history: { date: string; type: DonationType }[],
  nextType: DonationType,
  plannedDate: string,
): IntervalResult {
  if (history.length === 0) {
    return { ok: true, minDate: "" };
  }
  let minDate = "";
  let violation: IntervalViolation | null = null;
  for (const d of history) {
    const requiredDays = INTERVAL_DAYS[d.type][nextType];
    const candidate = addDays(d.date, requiredDays);
    if (candidate > minDate) minDate = candidate;
    if (plannedDate < candidate) {
      if (!violation || candidate > addDays(violation.fromDate, violation.requiredDays)) {
        violation = { fromDate: d.date, fromType: d.type, requiredDays };
      }
    }
  }
  if (violation) {
    return { ok: false, minDate, violation };
  }
  return { ok: true, minDate };
}
