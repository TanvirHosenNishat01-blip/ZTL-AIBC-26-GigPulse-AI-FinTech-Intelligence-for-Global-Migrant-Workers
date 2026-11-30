import { NavLink } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "./auth";
import { useI18n } from "./lib/i18n";
import { riskClass } from "./lib/format";

const links = [
  ["Worker", [["/app", "Home"], ["/earnings", "Earnings"], ["/shift-optimizer", "Shifts"], ["/expenses", "Expenses"], ["/tax", "Tax"], ["/remittance", "Remittance"], ["/career", "Career"], ["/copilot", "Copilot"], ["/memory", "Memory"]]],
  ["Risk", [["/risk-center", "Risk center"], ["/transactions", "Transactions"], ["/risk-analysis", "Analysis"], ["/fraud-alerts", "Alerts"], ["/aml-monitoring", "AML"], ["/watchlist", "Watchlist"], ["/cases", "Cases"], ["/rule-engine", "Rules"], ["/model-monitoring", "Models"], ["/research", "Research"]]],
  ["Admin", [["/admin", "Admin"], ["/audit", "Audit"], ["/security", "Security"], ["/architecture", "Architecture"], ["/docs", "Docs"], ["/presentation", "Demo"], ["/pitchdeck", "Pitch"]]],
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const { language, setLanguage, t } = useI18n();
  const auth = useAuth();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", localStorage.getItem("gigpulse-theme") === "dark");
  }, []);
  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-[#141611] dark:text-[#f3efe6]">
      <header className="border-b border-line bg-card/90 dark:border-stone-700 dark:bg-[#1c1f1a]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <NavLink to="/" className="font-serif text-xl">GigPulse</NavLink>
          <p className="text-sm text-stone-600 dark:text-stone-300">{t.demo}. Independent educational project. Not affiliated with LEADS.</p>
          <div className="flex items-center gap-2">
            <select aria-label="Language" value={language} onChange={(event) => setLanguage(event.target.value as "en" | "bn" | "es")} className="rounded border border-line bg-white px-2 py-1 dark:bg-stone-900">
              <option value="en">English</option>
              <option value="bn">বাংলা</option>
              <option value="es">Español</option>
            </select>
            <button
              type="button"
              className="rounded border border-line px-2 py-1"
              onClick={() => {
                const next = !document.documentElement.classList.contains("dark");
                document.documentElement.classList.toggle("dark", next);
                localStorage.setItem("gigpulse-theme", next ? "dark" : "light");
              }}
            >
              Theme
            </button>
            {auth.token ? (
              <button type="button" className="rounded bg-ink px-2 py-1 text-paper" onClick={auth.logout}>{auth.name}</button>
            ) : (
              <NavLink to="/app" className="rounded bg-ink px-2 py-1 text-paper">Sign in</NavLink>
            )}
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <nav aria-label="Primary" className="space-y-4 text-sm">
          {links.map(([group, items]) => (
            <div key={group}>
              <p className="mb-1 font-semibold">{group}</p>
              <ul className="space-y-1">
                {items.map(([to, label]) => (
                  <li key={to}><NavLink to={to} className={({ isActive }) => `block rounded px-2 py-1 ${isActive ? "bg-ink text-paper" : "hover:bg-white dark:hover:bg-stone-800"}`}>{label}</NavLink></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-card p-4 dark:border-stone-700 dark:bg-[#1c1f1a]">
      <h2 className="mb-3 font-serif text-2xl">{title}</h2>
      {children}
    </section>
  );
}

const RISK_WORDS = {
  en: { low: "Low", moderate: "Moderate", high: "High", critical: "Critical", clear: "Clear" },
  bn: { low: "নিম্ন", moderate: "মাঝারি", high: "উচ্চ", critical: "সংকটাপন্ন", clear: "পরিষ্কার" },
  es: { low: "Bajo", moderate: "Moderado", high: "Alto", critical: "Critico", clear: "Despejado" },
} as const;

export function RiskBadge({ band }: { band: string | null | undefined }) {
  const { language } = useI18n();
  const key = band && band in RISK_WORDS.en ? (band as keyof (typeof RISK_WORDS)["en"]) : "clear";
  return <span className={`inline-flex items-center gap-2 rounded-full border px-2 py-1 text-sm ${riskClass(band)}`}><span aria-hidden="true">●</span>{RISK_WORDS[language][key]}</span>;
}

export function ErrorText({ error }: { error: string }) {
  return <p role="alert" className="mt-3 text-brick">{error}</p>;
}

export function useThemeInit() {
  return null;
}
