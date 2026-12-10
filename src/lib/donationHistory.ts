import type { DonationType } from "./donationRules";

export type PastDonation = {
  id: string;
  date: string;
  type: DonationType;
};

export type PlannedDonation = {
  id: string;
  date: string;
  type: DonationType;
};

const DONATIONS_KEY = "flowdonor.donations.v1";
const PLAN_KEY = "flowdonor.plan.v1";

function isValidDonation(v: unknown): v is PastDonation {
  if (typeof v !== "object" || v === null) return false;
  const d = v as Record<string, unknown>;
  return (
    typeof d.id === "string" &&
    typeof d.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(d.date) &&
    (d.type === "whole" || d.type === "plasma")
  );
}

export function loadDonations(): PastDonation[] {
  try {
    const raw = localStorage.getItem(DONATIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidDonation);
  } catch {
    return [];
  }
}

export function saveDonations(list: PastDonation[]): void {
  localStorage.setItem(DONATIONS_KEY, JSON.stringify(list));
}

export function loadPlan(): PlannedDonation | null {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidDonation(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function savePlan(plan: PlannedDonation | null): void {
  if (plan === null) {
    localStorage.removeItem(PLAN_KEY);
  } else {
    localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  }
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
