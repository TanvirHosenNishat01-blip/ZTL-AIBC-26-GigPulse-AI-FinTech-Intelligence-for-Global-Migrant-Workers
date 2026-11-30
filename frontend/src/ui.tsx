import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "./auth";
import { useI18n } from "./lib/i18n";
import { riskClass } from "./lib/format";

type Item = { to: string; label: string; children?: Item[] };

export function Shell({ children }: { children: React.ReactNode }) {
  const { language, setLanguage, t } = useI18n();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const role = auth.role || "worker";
  const nav = role === "admin" ? adminNav(t) : role === "analyst" ? analystNav(t) : workerNav(t);
  return (
    <div className="min-h-screen bg-canvas text-ink dark:bg-[#0B1220] dark:text-[#F1F5F9]">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 dark:border-slate-700 dark:bg-[#111C2E]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <NavLink to="/" className="text-lg font-semibold text-navy dark:text-white">GigPulse</NavLink>
            <p className="text-xs text-muted dark:text-slate-400">{t.demo}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="rounded border border-line px-2 py-1 text-sm md:hidden" onClick={() => setOpen((value) => !value)}>{t.menu}</button>
            <select aria-label={t.language} value={language} onChange={(event) => setLanguage(event.target.value as "en" | "bn" | "es")} className="rounded border border-line bg-white px-2 py-1 text-sm dark:bg-[#0B1220]">
              <option value="en">English</option>
              <option value="bn">বাংলা</option>
              <option value="es">Español</option>
            </select>
            <button type="button" className="rounded border border-line px-2 py-1 text-sm" onClick={() => {
              const next = !document.documentElement.classList.contains("dark");
              document.documentElement.classList.toggle("dark", next);
              localStorage.setItem("gigpulse-theme", next ? "dark" : "light");
            }}>{t.theme}</button>
            {auth.token ? <button type="button" className="rounded bg-navy px-2 py-1 text-sm text-white" onClick={auth.logout}>{auth.name}</button> : <NavLink className="rounded bg-navy px-2 py-1 text-sm text-white" to="/app">{t.signIn}</NavLink>}
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-4 md:grid-cols-[220px_1fr]">
        <nav aria-label="Primary" className={`${open ? "block" : "hidden"} md:block`}>
          <ul className="space-y-1 text-sm">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={({ isActive }) => `block rounded px-3 py-2 ${isActive ? "bg-navy text-white" : "hover:bg-white dark:hover:bg-[#111C2E]"}`} onClick={() => setOpen(false)}>{item.label}</NavLink>
                {item.children && (
                  <ul className="ml-3 border-l border-line pl-2">
                    {item.children.map((child) => (
                      <li key={child.to}><NavLink to={child.to} className={({ isActive }) => `block rounded px-2 py-1 ${isActive ? "text-teal" : "text-muted dark:text-slate-400"}`} onClick={() => setOpen(false)}>{child.label}</NavLink></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 space-y-4">{children}</main>
      </div>
    </div>
  );
}

function workerNav(t: Record<string, string>): Item[] {
  return [
    { to: "/app", label: t.overview },
    { to: "/earnings", label: t.earnings },
    { to: "/shift-optimizer", label: t.shifts },
    { to: "/expenses", label: t.money, children: [{ to: "/expenses", label: t.expenses }, { to: "/mileage", label: t.mileage }, { to: "/tax", label: t.tax }, { to: "/savings", label: t.savings }, { to: "/cashflow", label: t.cashflow }] },
    { to: "/remittance", label: t.remittance },
    { to: "/copilot", label: t.assistant },
    { to: "/memory", label: t.more, children: [{ to: "/memory", label: t.memory }, { to: "/career", label: t.career }, { to: "/docs", label: t.docs }] },
  ];
}

function analystNav(t: Record<string, string>): Item[] {
  return [
    { to: "/risk-center", label: t.riskOverview },
    { to: "/transactions", label: t.live },
    { to: "/fraud-alerts", label: t.alerts },
    { to: "/cases", label: t.investigations },
    { to: "/aml-monitoring", label: t.aml, children: [{ to: "/watchlist", label: t.watchlist }] },
    { to: "/research", label: t.more, children: [{ to: "/model-monitoring", label: t.models }, { to: "/rule-engine", label: t.rules }, { to: "/docs", label: t.docs }] },
  ];
}

function adminNav(t: Record<string, string>): Item[] {
  return [
    { to: "/admin", label: t.overview },
    { to: "/rule-engine", label: t.rules },
    { to: "/model-monitoring", label: t.models },
    { to: "/admin", label: t.users },
    { to: "/audit", label: t.audit, children: [{ to: "/security", label: t.security }] },
    { to: "/docs", label: t.more },
  ];
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-4 shadow-card dark:border-slate-700 dark:bg-[#111C2E]">
      <h1 className="mb-3 text-xl font-semibold text-navy dark:text-white">{title}</h1>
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
  return <span className={`inline-flex items-center gap-2 rounded-full border px-2 py-0.5 text-sm ${riskClass(band)}`}><span aria-hidden="true">●</span>{RISK_WORDS[language][key]}</span>;
}

export function ErrorText({ error }: { error: string }) {
  return <p role="alert" className="mt-2 text-sm text-brick">{error}</p>;
}

export function StaffOnly({ children }: { children: React.ReactNode }) {
  const { role, token } = useAuth();
  const { t } = useI18n();
  if (!token) return <Panel title={t.signIn}><a className="text-teal" href="/app">{t.signIn}</a></Panel>;
  if (role !== "analyst" && role !== "admin") {
    return <Panel title={t.restricted}><p>{t.restrictedBody}</p><a className="text-teal" href="/demo-analyst">{t.openAnalyst}</a></Panel>;
  }
  return <>{children}</>;
}
