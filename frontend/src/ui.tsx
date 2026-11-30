import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Bell, ChevronDown, ChevronRight, Shield, Sparkles } from "lucide-react";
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
  const [switching, setSwitching] = useState(false);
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

  async function switchPersona(persona: "worker" | "analyst" | "admin") {
    setSwitching(true);
    try {
      await auth.demo(persona);
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0F172A] dark:bg-[#0B1220] dark:text-[#F1F5F9]">
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur dark:border-[#263548] dark:bg-[#0F172A]/95">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <NavLink to="/" className="flex items-center gap-2 text-lg font-semibold text-[#12304A] dark:text-white"><Shield size={18} className="text-[#087F8C]" /> GigPulse</NavLink>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{role === "admin" ? t.adminWorkspace : role === "analyst" ? t.analystWorkspace : t.workerWorkspace}</p>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div className="hidden items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs dark:border-[#263548] dark:bg-[#111C2E] lg:flex">
              {(["worker", "analyst", "admin"] as const).map((persona) => (
                <button
                  key={persona}
                  type="button"
                  disabled={switching}
                  onClick={() => switchPersona(persona)}
                  className={`rounded-md px-2 py-1 capitalize transition ${role === persona ? "bg-[#12304A] font-medium text-white shadow-sm dark:bg-[#087F8C]" : "text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"}`}
                >
                  {persona}
                </button>
              ))}
            </div>
            <input aria-label="Search menu" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search menu" className="hidden w-40 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-sm focus:border-[#087F8C] dark:border-[#263548] dark:bg-[#111C2E] md:block" />
            <NavLink to="/fraud-alerts" className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs transition hover:border-[#087F8C] dark:border-[#263548]" title="Open alerts on this account">
              <Bell size={14} className={notes > 0 ? "text-amber-600" : ""} />
              <span className="font-medium">{notes}</span>
            </NavLink>
            <button type="button" className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-sm transition hover:bg-[#F5F7FA] dark:border-[#263548] dark:hover:bg-[#182538]" onClick={() => setOpen((value) => !value)}>{open ? t.menu : t.menu}</button>
            <select aria-label={t.language} value={language} onChange={(event) => setLanguage(event.target.value as "en" | "bn" | "es")} className="rounded-lg border border-line bg-white px-2 py-1 text-sm dark:border-[#263548] dark:bg-[#0B1220]">
              <option value="en">English</option>
              <option value="bn">বাংলা</option>
              <option value="es">Español</option>
            </select>
            <button type="button" className="rounded-lg border border-line px-2.5 py-1 text-sm transition hover:bg-[#F5F7FA] dark:border-[#263548] dark:hover:bg-[#182538]" onClick={() => {
              const next = !document.documentElement.classList.contains("dark");
              document.documentElement.classList.toggle("dark", next);
              localStorage.setItem("gigpulse-theme", next ? "dark" : "light");
            }}>{t.theme}</button>
            {auth.token ? <button type="button" className="rounded-lg bg-navy px-2.5 py-1 text-sm font-medium text-white transition hover:opacity-90" onClick={auth.logout}>{auth.name}</button> : <NavLink className="rounded-lg bg-navy px-2.5 py-1 text-sm font-medium text-white" to="/app">{t.signIn}</NavLink>}
          </div>
        </div>
      </header>
      <div className={`app-shell ${open ? "sidebar-open" : "sidebar-hidden"}`}>
        <nav aria-label="Primary" className={`sidebar ${open ? "block" : "hidden"} overflow-y-auto border-r border-[#E2E8F0] bg-white p-3 dark:border-[#263548] dark:bg-[#0F172A]`}>
          <ul className="space-y-1 text-sm">
            {nav.map((item) => (
              <li key={`${item.to}-${item.label}`}>
                <NavLink to={item.to} className={({ isActive }) => `block rounded-lg px-3 py-2 font-medium transition ${isActive ? "bg-navy text-white shadow-sm" : "hover:bg-[#F5F7FA] dark:hover:bg-[#182538]"}`} onClick={() => { if (window.innerWidth < 768) setOpen(false); }}>{item.label}</NavLink>
                {item.children && (
                  <ul className="ml-3 mt-1 space-y-0.5 border-l border-[#E2E8F0] pl-2 dark:border-[#263548]">
                    {item.children.map((child) => (
                      <li key={child.to}><NavLink to={child.to} className={({ isActive }) => `block rounded-md px-2 py-1.5 transition ${isActive ? "bg-[#F0FDFA] font-medium text-[#087F8C] dark:bg-[#112233] dark:text-[#2DD4BF]" : "text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"}`} onClick={() => { if (window.innerWidth < 768) setOpen(false); }}>{child.label}</NavLink></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <main className="main-content space-y-4 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">{crumb}</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-medium text-[#0369A1] dark:bg-[#1E293B] dark:text-[#38BDF8]">
              <Sparkles size={12} /> Interactive View
            </span>
          </div>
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
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 dark:border-[#263548] dark:bg-[#162235]">
        <h1 className="text-xl font-semibold text-[#12304A] dark:text-white">This page hit an error</h1>
        <p className="mt-2 text-sm">{this.state.message}</p>
        <button type="button" className="mt-3 rounded bg-[#12304A] px-3 py-2 text-white" onClick={() => this.setState({ message: "" })}>Try again</button>
      </section>
    );
  }
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-card md:p-5 dark:border-[#263548] dark:bg-[#162235]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#12304A] dark:text-white">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function CollapsibleSection({
  title,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  badge?: string | number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#263548] dark:bg-[#111C2E]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold text-[#12304A] transition hover:bg-[#F1F5F9] dark:text-white dark:hover:bg-[#182538]"
      >
        <span className="flex items-center gap-2">
          {open ? <ChevronDown size={16} className="text-[#087F8C]" /> : <ChevronRight size={16} className="text-[#475569]" />}
          {title}
        </span>
        {badge !== undefined && (
          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#475569] shadow-sm dark:bg-[#1E293B] dark:text-[#94A3B8]">
            {badge}
          </span>
        )}
      </button>
      {open && <div className="border-t border-[#E2E8F0] bg-white p-4 dark:border-[#263548] dark:bg-[#162235]">{children}</div>}
    </div>
  );
}

export function TabBar({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[#E2E8F0] pb-2 dark:border-[#263548]" role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              isActive
                ? "bg-[#12304A] text-white shadow-sm dark:bg-[#087F8C]"
                : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#182538] dark:hover:text-white"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className={`rounded-full px-1.5 py-0.2 text-xs ${isActive ? "bg-white/20 text-white" : "bg-[#E2E8F0] text-[#475569] dark:bg-[#263548] dark:text-[#94A3B8]"}`}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function PaginationBar({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
  onPageSizeChange?: (size: number) => void;
}) {
  if (total <= 10) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569] dark:border-[#263548] dark:bg-[#111C2E] dark:text-[#94A3B8]">
      <span>
        Showing <strong className="text-[#0F172A] dark:text-white">{start}–{end}</strong> of <strong className="text-[#0F172A] dark:text-white">{total}</strong> records
      </span>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-xs dark:border-[#263548] dark:bg-[#162235]"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>All ({total})</option>
          </select>
        )}
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded border border-[#E2E8F0] bg-white px-2 py-1 font-medium disabled:opacity-40 dark:border-[#263548] dark:bg-[#162235]"
        >
          Prev
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded border border-[#E2E8F0] bg-white px-2 py-1 font-medium disabled:opacity-40 dark:border-[#263548] dark:bg-[#162235]"
        >
          Next
        </button>
      </div>
    </div>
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
  return <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-xs font-medium ${riskClass(band)}`}><span aria-hidden="true">●</span>{RISK_WORDS[language][key]}</span>;
}

export function ErrorText({ error }: { error: string }) {
  return <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-brick dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">{error}</p>;
}

export function StaffOnly({ children }: { children: React.ReactNode }) {
  const { role, token } = useAuth();
  const { t } = useI18n();
  if (!token) return <Panel title={t.signIn}><a className="text-teal underline" href="/app">{t.signIn}</a></Panel>;
  if (role !== "analyst" && role !== "admin") {
    return <Panel title={t.restricted}><p>{t.restrictedBody}</p><a className="mt-2 inline-block rounded bg-[#087F8C] px-3 py-1.5 text-sm text-white" href="/demo-analyst">{t.openAnalyst}</a></Panel>;
  }
  return <>{children}</>;
}
