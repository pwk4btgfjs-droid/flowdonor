export type StatusCode = "urgent" | "need" | "sufficient" | "no_urgent" | "unknown";
export type BloodGroup = "0(I) Rh+" | "0(I) Rh-" | "A(II) Rh+" | "A(II) Rh-" | "B(III) Rh+" | "B(III) Rh-" | "AB(IV) Rh+" | "AB(IV) Rh-";
export const BLOOD_GROUPS: BloodGroup[] = [
  "0(I) Rh+", "0(I) Rh-", "A(II) Rh+", "A(II) Rh-",
  "B(III) Rh+", "B(III) Rh-", "AB(IV) Rh+", "AB(IV) Rh-",
];
export type BloodStatus = { group: BloodGroup; statusCode: StatusCode; statusLabel: string; rawCssClass: string | null };
export type CenterId = "sklif" | "fmba";
export type Center = {
  id: CenterId;
  name: string;
  address: string;
  locationNote?: string;
  lat: number;
  lon: number;
  sourceUrl: string;
};
export const CENTERS: Center[] = [
  {
    id: "sklif", name: "НИИ им. Н. В. Склифосовского",
    address: "Москва, Большая Сухаревская площадь, 3, стр. 12",
    locationNote: "Метка показывает комплекс института, а не подтвержденный вход для доноров.",
    lat: 55.77453, lon: 37.636434,
    sourceUrl: "https://sklif.mos.ru/donation/krov/",
  },
  {
    id: "fmba", name: "Центр крови ФМБА России",
    address: "Москва, Щукинская улица, 6, корп. 2",
    lat: 55.810009, lon: 37.479488,
    sourceUrl: "https://bloodfmba.ru/",
  },
];
export type CenterCheck = {
  id: CenterId;
  sourceUrl: string;
  checkedAt: string | null;
  lastSuccessAt: string | null;
  sourceUpdateDate: string | null;
  httpStatus: number | null;
  error: string | null;
  groupResults: BloodStatus[];
};
export type StatusSnapshot = { schemaVersion: number; generatedAt: string | null; centers: Record<CenterId, CenterCheck> };

export const STATUS_LABELS: Record<StatusCode, string> = {
  urgent: "Повышенная потребность",
  need: "Есть потребность",
  sufficient: "Достаточный запас",
  no_urgent: "Нет экстренной потребности",
  unknown: "Нет подтвержденных сведений",
};
export const STATUS_CLASSES: Record<StatusCode, string> = {
  urgent: "border-red-200 bg-red-50 text-red-800",
  need: "border-amber-200 bg-amber-50 text-amber-800",
  sufficient: "border-emerald-200 bg-emerald-50 text-emerald-800",
  no_urgent: "border-slate-200 bg-slate-50 text-slate-700",
  unknown: "border-slate-200 bg-slate-100 text-slate-600",
};
