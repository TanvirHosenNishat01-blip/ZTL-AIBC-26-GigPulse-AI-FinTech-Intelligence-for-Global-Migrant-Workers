import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Bell, Shield } from "lucide-react";
import { useAuth } from "./auth";
import { useI18n } from "./lib/i18n";
import { riskClass } from "./lib/format";

type Item = { to: string; label: string; children?: Item[] };

export function Shell({ children }: { children: React.ReactNode }) {
  const { language, setLanguage, t } = useI18n();
  const auth = useAuth();
  const [open, setOpen] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState(0);
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  const role = auth.role || "worker";
  const nav = (role === "admin" ? adminNav(t) : role === "analyst" ? analystNav(t) : workerNav(t)).map((item) => ({
    ...item,
    children: item.children?.filter((child) => child.label.toLowerCase().includes(query.toLowerCase())),
  })).filter((item) => item.label.toLowerCase().includes(query.toLowerCase()) || (item.children && item.children.length > 0));
  const crumb = useMemo(() => location.pathname.split("/").filter(Boolean).join(" / ") || "home", [location.pathname]);
  useEffect(() => {
    if (!auth.token) return;
    fetch("/api/v1/alerts", { headers: { Authorization: `Bearer ${auth.token}` } })
      .then((response) => response.ok ? response.json() : { items: [] })
      .then((body) => setNotes((body.items || []).filter((row: { status?: string }) => row.status !== "closed").length))
      .catch(() => setNotes(0));
  }, [auth.token, location.pathname]);
  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0F172A] dark:bg-[#0B1220] dark:text-[#F1F5F9]">
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white dark:border-[#263548] dark:bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <NavLink to="/" className="flex items-center gap-2 text-lg font-semibold text-[#12304A] dark:text-white"><Shield size={18} /> GigPulse</NavLink>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{role === "admin" ? t.adminWorkspace : role === "analyst" ? t.analystWorkspace : t.workerWorkspace}</p>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <input aria-label="Search menu" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search menu" className="hidden w-40 rounded border border-[#E2E8F0] px-2 py-1 text-sm dark:border-[#263548] dark:bg-[#111C2E] md:block" />
            <span className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] px-2 py-1 text-xs dark:border-[#263548]" title="Open alerts on this account"><Bell size={14} /> {notes}</span>
            <button type="button" className="rounded border border-[#E2E8F0] px-2 py-1 text-sm dark:border-[#263548]" onClick={() => setOpen((value) => !value)}>{open ? t.menu : t.menu}</button>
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
      <div className={`app-shell ${open ? "sidebar-open" : "sidebar-hidden"}`}>
        <nav aria-label="Primary" className={`sidebar ${open ? "block" : "hidden"} overflow-y-auto border-r border-[#E2E8F0] bg-white p-3 dark:border-[#263548] dark:bg-[#0F172A]`}>
          <ul className="space-y-1 text-sm">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={({ isActive }) => `block rounded px-3 py-2 ${isActive ? "bg-navy text-white" : "hover:bg-[#F5F7FA] dark:hover:bg-[#182538]"}`} onClick={() => { if (window.innerWidth < 768) setOpen(false); }}>{item.label}</NavLink>
                {item.children && (
                  <ul className="ml-3 border-l border-[#E2E8F0] pl-2 dark:border-[#263548]">
                    {item.children.map((child) => (
                      <li key={child.to}><NavLink to={child.to} className={({ isActive }) => `block rounded px-2 py-1 ${isActive ? "text-[#087F8C]" : "text-[#475569] dark:text-[#94A3B8]"}`} onClick={() => { if (window.innerWidth < 768) setOpen(false); }}>{child.label}</NavLink></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <main className="main-content space-y-4 p-4 md:p-6">
          <p className="text-xs uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]">{crumb}</p>
          <PageBoundary>{children}</PageBoundary>
        </main>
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

export class PageBoundary extends Component<{ children: ReactNode }, { message: string }> {
  state = { message: "" };

  static getDerivedStateFromError(error: Error) {
    return { message: error.message || "This page could not be shown." };
  }

  render() {
    if (!this.state.message) return this.props.children;
    return (
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <h1 className="text-xl font-semibold text-[#12304A]">This page hit an error</h1>
        <p className="mt-2 text-sm">{this.state.message}</p>
        <button type="button" className="mt-3 rounded bg-[#12304A] px-3 py-2 text-white" onClick={() => this.setState({ message: "" })}>Try again</button>
      </section>
    );
  }
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-card dark:border-[#263548] dark:bg-[#162235]">
      <h1 className="mb-3 text-2xl font-semibold text-[#12304A] dark:text-white">{title}</h1>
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
