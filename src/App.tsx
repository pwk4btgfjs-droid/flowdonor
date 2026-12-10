import { useState } from "react";
import { CalendarDays, MapPin, Stethoscope } from "lucide-react";
import CalendarView from "./components/CalendarView";
import DiagnosticsView from "./DiagnosticsView";
import MapView from "./components/MapView";

type Tab = "calendar" | "map" | "diagnostics";

const TABS: { id: Tab; label: string; icon: typeof CalendarDays; disabled?: boolean }[] = [
  { id: "calendar", label: "Мой календарь", icon: CalendarDays },
  { id: "map", label: "Карта центров", icon: MapPin },
  { id: "diagnostics", label: "Техническая диагностика", icon: Stethoscope },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("calendar");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600">
              <Stethoscope className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">FlowDonor</h1>
              <p className="text-sm text-slate-500">
                Планирование донорства крови — прототип
              </p>
            </div>
          </div>
          <nav className="mt-5 flex flex-wrap gap-2">
            {TABS.map(({ id, label, icon: Icon, disabled }) => (
              <button
                key={id}
                onClick={() => !disabled && setTab(id)}
                disabled={disabled}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                  tab === id
                    ? "bg-rose-600 text-white"
                    : disabled
                      ? "cursor-not-allowed bg-slate-100 text-slate-400"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
                title={disabled ? "Раздел будет доступен на следующем этапе" : undefined}
              >
                <Icon className="h-4 w-4" />
                {label}
                {disabled && <span className="text-xs">(скоро)</span>}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {tab === "calendar" && <CalendarView />}
        {tab === "map" && <MapView />}
        {tab === "diagnostics" && <DiagnosticsView />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        FlowDonor — справочный сервис. История донаций хранится локально в браузере и не
        передаётся на сервер.
      </footer>
    </div>
  );
}
