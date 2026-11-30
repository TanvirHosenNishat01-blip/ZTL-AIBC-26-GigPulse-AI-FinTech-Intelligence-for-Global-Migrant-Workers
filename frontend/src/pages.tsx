import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Bar, BarChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "./auth";
import { api } from "./lib/api";
import { centsToChartDollars, dollarsFromCents } from "./lib/format";
import { useI18n } from "./lib/i18n";
import { CollapsibleSection, ErrorText, PaginationBar, Panel, RiskBadge, TabBar } from "./ui";

function useLoad<T>(path: string | null) {
  const { token } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path));
  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    let cancel = false;
    setLoading(true);
    setError("");
    api<T>(path, {}, token)
      .then((next) => { if (!cancel) setData(next); })
      .catch((reason: Error) => { if (!cancel) setError(reason.message); })
      .finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [path, token]);
  function reload() {
    if (!path) return Promise.resolve(null);
    setLoading(true);
    setError("");
    return api<T>(path, {}, token)
      .then((next) => { setData(next); return next; })
      .catch((reason: Error) => { setError(reason.message); throw reason; })
      .finally(() => setLoading(false));
  }
  return { data, error, loading, reload };
}

export function Landing() {
  const [simGross, setSimGross] = useState(1200);
  const [simHours, setSimHours] = useState(35);
  const simFees = Math.round(simGross * 0.14);
  const simCosts = Math.round(simHours * 4.8);
  const simTax = Math.round(Math.max(0, simGross - simFees - simCosts) * 0.153);
  const simNet = Math.max(0, simGross - simFees - simCosts - simTax);
  const simHourly = simHours > 0 ? (simNet / simHours).toFixed(2) : "0.00";

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F172A]">
      <header className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-6 py-4">
        <p className="text-lg font-semibold text-[#12304A]">GigPulse</p>
        <div className="flex items-center gap-4">
          <a className="text-sm font-medium text-[#475569] hover:text-[#12304A]" href="/demo-user">Live Demo</a>
          <a className="text-sm font-medium text-[#087F8C]" href="/docs">Documentation</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-16">
        <section className="mt-8 grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="inline-block rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-medium text-[#0369A1]">Research prototype · synthetic data · not a LEADS product</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight text-[#12304A]">Work smarter. Earn better. Stay financially secure.</h1>
            <p className="mt-3 text-lg text-[#475569]">AI-powered income intelligence and financial risk management for immigrant gig workers.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a className="rounded-lg bg-[#12304A] px-4 py-2.5 font-medium text-white shadow-sm transition hover:opacity-95" href="/demo-user">Worker demo</a>
              <a className="rounded-lg bg-[#087F8C] px-4 py-2.5 font-medium text-white shadow-sm transition hover:opacity-95" href="/demo-analyst">RiskShield demo</a>
              <a className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 font-medium text-[#12304A] transition hover:bg-[#F8FAFC]" href="/demo-admin">Admin demo</a>
            </div>
          </div>
          <aside className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-card" aria-label="Synthetic dashboard preview">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#087F8C]">Synthetic demonstration</p>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">Seeded statement</span>
            </div>
            <p className="mt-1 text-sm text-[#475569]">Seeded worker statement. These are not live market statistics.</p>
            <div className="kpi-grid mt-4">
              <article className="kpi-card rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"><p className="text-sm text-[#475569]">Gross income</p><p className="text-2xl font-semibold text-[#12304A]">$4,201.00</p></article>
              <article className="kpi-card rounded-xl border border-[#E2E8F0] bg-[#F0FDFA] p-4"><p className="text-sm text-[#087F8C]">True net</p><p className="text-2xl font-semibold text-[#12304A]">$2,148.93</p></article>
              <article className="kpi-card rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"><p className="text-sm text-[#475569]">Net hourly</p><p className="text-2xl font-semibold text-[#12304A]">$12.64</p></article>
              <article className="kpi-card rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"><p className="text-sm text-[#475569]">Expenses</p><p className="text-2xl font-semibold text-[#12304A]">$718.00</p></article>
            </div>
          </aside>
        </section>

        <section className="mt-10 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#12304A]">Interactive True-Net Pay Simulator</h2>
              <p className="text-sm text-[#475569]">Adjust weekly gross pay and driving hours to see why gross earnings differ from true take-home pay.</p>
            </div>
            <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-medium text-[#475569]">Instant Estimate</span>
          </div>
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <label className="block text-sm font-medium text-[#12304A]">
                Weekly Gross Pay: <span className="font-bold text-[#087F8C]">${simGross}</span>
                <input type="range" min="300" max="3000" step="50" value={simGross} onChange={(e) => setSimGross(Number(e.target.value))} className="mt-1.5 w-full accent-[#087F8C]" />
              </label>
              <label className="block text-sm font-medium text-[#12304A]">
                Unique Online Hours: <span className="font-bold text-[#087F8C]">{simHours} hrs</span>
                <input type="range" min="10" max="70" step="1" value={simHours} onChange={(e) => setSimHours(Number(e.target.value))} className="mt-1.5 w-full accent-[#12304A]" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#475569]">Platform & Instant Fees</p>
                <p className="mt-1 text-lg font-semibold text-[#B45309]">-${simFees}</p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#475569]">Vehicle & Fuel Costs</p>
                <p className="mt-1 text-lg font-semibold text-[#B45309]">-${simCosts}</p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#475569]">Tax Reserve (15.3%)</p>
                <p className="mt-1 text-lg font-semibold text-[#475569]">-${simTax}</p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-medium text-emerald-800">Estimated True Net</p>
                <p className="mt-1 text-lg font-bold text-emerald-900">${simNet} (${simHourly}/hr)</p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-10 grid gap-4 md:grid-cols-4">
          {[
            ["Income intelligence", "True net pay after fees, costs, and a tax reserve."],
            ["Shift optimization", "A rested week from the OR-Tools planner."],
            ["Financial risk protection", "Rules, a random forest, and an isolation forest."],
            ["Cross-border planning", "Simulated remittance quotes. No money is sent."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-card transition hover:border-[#087F8C]"><h2 className="font-semibold text-[#12304A]">{title}</h2><p className="mt-2 text-sm text-[#475569]">{body}</p></article>
          ))}
        </section>
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-[#12304A]">How it works</h2>
          <ol className="mt-3 grid gap-3 md:grid-cols-4">
            {["Record earnings", "Calculate true net", "Plan a rested week", "Review synthetic risk"].map((step, index) => (
              <li key={step} className="rounded-xl border border-[#E2E8F0] bg-white p-4"><span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#E0F2FE] text-xs font-bold text-[#087F8C]">{index + 1}</span><p className="mt-2 font-semibold text-[#12304A]">{step}</p></li>
            ))}
          </ol>
        </section>
        <section className="mt-8 grid gap-3 md:grid-cols-3">
          <a className="rounded-xl border border-[#E2E8F0] bg-white p-4 transition hover:border-[#087F8C]" href="/demo-user"><h2 className="font-semibold text-[#12304A]">Worker demo</h2><p className="text-sm text-[#475569]">Amina Rahman’s seeded earnings.</p></a>
          <a className="rounded-xl border border-[#E2E8F0] bg-white p-4 transition hover:border-[#087F8C]" href="/demo-analyst"><h2 className="font-semibold text-[#12304A]">Risk analyst demo</h2><p className="text-sm text-[#475569]">Score a synthetic transfer and open a case.</p></a>
          <a className="rounded-xl border border-[#E2E8F0] bg-white p-4 transition hover:border-[#087F8C]" href="/demo-admin"><h2 className="font-semibold text-[#12304A]">Administrator demo</h2><p className="text-sm text-[#475569]">Users, rules, and the audit chain.</p></a>
        </section>
      </main>
      <footer className="border-t bg-white px-6 py-4 text-sm text-[#475569]">Independent educational prototype. No bank integration and no LEADS endorsement.</footer>
    </div>
  );
}

export function LoginPanel() {
  const auth = useAuth();
  const [error, setError] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await auth.login(String(form.get("email")), String(form.get("password")));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed");
    }
  }
  if (auth.token) return null;
  return (
    <form onSubmit={onSubmit} className="mb-4 grid gap-2 rounded-xl border border-line bg-white p-4 shadow-card dark:border-[#263548] dark:bg-[#162235]">
      <p className="text-sm font-semibold text-[#12304A] dark:text-white">Sign in to your workspace</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Email<input name="email" type="email" required className="mt-1 w-full rounded border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" defaultValue="amina.rahman@demo.gigpulse.test" /></label>
        <label className="text-sm">Password<input name="password" type="password" required className="mt-1 w-full rounded border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" defaultValue="WorkerDemo#2026" /></label>
      </div>
      <div className="mt-1 flex flex-wrap gap-2">
        <button className="rounded-lg bg-ink px-4 py-1.5 text-sm font-medium text-white" type="submit">Sign in</button>
        <button type="button" onClick={() => auth.demo("worker")} className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm hover:bg-[#F8FAFC] dark:border-[#263548]">Quick Worker Demo</button>
        <button type="button" onClick={() => auth.demo("analyst")} className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm hover:bg-[#F8FAFC] dark:border-[#263548]">Quick Analyst Demo</button>
      </div>
      {error && <ErrorText error={error} />}
    </form>
  );
}

export function Dashboard() {
  const { t, language } = useI18n();
  const { token } = useAuth();
  const [daysWindow, setDaysWindow] = useState<7 | 14 | 30>(30);
  const [activeTab, setActiveTab] = useState("charts");
  const { data, error, reload } = useLoad<Record<string, unknown>>(token ? "/api/v1/dashboard/worker" : null);
  const trends = useLoad<{ points: Array<{ day: string; gross_cents: number; net_cents: number }> }>(token ? "/api/v1/earnings/trends?days=30" : null);
  const statement = (data?.statement || {}) as Record<string, unknown>;
  const platforms = (data?.platforms || []) as Array<{ platform: string; net: string; net_cents?: number }>;
  const safety = (data?.safety || {}) as { status?: string; guidance?: Record<string, { model?: string; disclaimer?: string }> };
  const guidance = safety.guidance?.[language] || safety.guidance?.en;

  const filteredPoints = useMemo(() => {
    const all = trends.data?.points || [];
    return all.slice(-daysWindow);
  }, [trends.data?.points, daysWindow]);

  const grossVal = Number(data?.total_income || 0);
  const netVal = Number(data?.true_net_income || 0);
  const takeHomeRatio = grossVal > 0 ? Math.round((netVal / grossVal) * 100) : 0;

  return (
    <div className="space-y-4">
      <LoginPanel />
      <Panel
        title="Worker dashboard"
        subtitle="At-a-glance financial intelligence, true net take-home ratio, and interactive platform breakdown"
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-xs dark:border-[#263548] dark:bg-[#111C2E]">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDaysWindow(d)}
                className={`rounded px-2 py-1 font-medium transition ${daysWindow === d ? "bg-[#12304A] text-white dark:bg-[#087F8C]" : "text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8]"}`}
              >
                {d}D
              </button>
            ))}
          </div>
        }
      >
        {error && <><ErrorText error={error} /><button type="button" className="mt-2 rounded border px-3 py-1 text-sm" onClick={() => reload().catch(() => undefined)}>Retry</button></>}
        {!token && <p>Sign in or open the worker demo to load your records.</p>}
        {token && !data && !error && <p>Loading your financial records…</p>}
        <div className="kpi-grid">
          <Stat label={t.income} value={data ? usd(data.total_income) : "Loading"} hint="All recorded gross pay, tips, and bonuses" />
          <Stat label={t.net} value={data ? usd(data.true_net_income) : "Loading"} hint="Gross minus fees, operating costs, and the tax reserve" badge={grossVal > 0 ? `${takeHomeRatio}% take-home` : undefined} />
          <Stat label={t.hourly} value={data ? (data.net_hourly ? `$${data.net_hourly}` : "No online hours") : "Loading"} hint="True net divided by unique online hours" />
          <Stat label={t.expenses} value={data ? usd(data.expenses) : "Loading"} hint="Fuel, maintenance, depreciation, tolls, and instant fees" />
          <div className="kpi-card flex flex-col justify-between rounded-xl border border-line bg-[#F8FAFC] p-4 dark:border-[#263548] dark:bg-[#111C2E]">
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{t.safety}</p>
            <div className="mt-2"><RiskBadge band={safety.status} /></div>
            <p className="mt-2 text-xs text-[#475569] dark:text-[#94A3B8]">Real-time protection check</p>
          </div>
        </div>

        {grossVal > 0 && (
          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#263548] dark:bg-[#111C2E]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
              <span>True Net Efficiency ({takeHomeRatio}% of Gross kept after costs & tax reserve)</span>
              <span className="text-[#475569] dark:text-[#94A3B8]">Duplicates excluded: {String(statement.duplicate_count ?? 0)} · Overlap minutes counted once: {String(statement.overlap_minutes ?? 0)}.</span>
            </div>
            <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div className="bg-[#15803D] transition-all" style={{ width: `${Math.min(100, takeHomeRatio)}%` }} title="True Net Income" />
              <div className="bg-[#087F8C] transition-all" style={{ width: `${Math.max(0, 100 - takeHomeRatio)}%` }} title="Costs, Fees & Tax Reserve" />
            </div>
          </div>
        )}

        <div className="mt-4">
          <TabBar
            tabs={[
              { id: "charts", label: "Visual Charts" },
              { id: "breakdown", label: "Statement & Platform Details", count: platforms.length },
            ]}
            active={activeTab}
            onChange={setActiveTab}
          />
        </div>

        {activeTab === "charts" ? (
          <div className="mt-2 grid gap-4 lg:grid-cols-2">
            <div className="h-64 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]" role="img" aria-label="Gross and net income in US dollars by day">
              <h2 className="mb-2 text-base font-semibold">Income trend (USD per day · last {daysWindow} days)</h2>
              {filteredPoints.length === 0 ? <p className="text-sm">No paid days in this range.</p> : (
              <ResponsiveContainer width="100%" height="85%">
                <LineChart data={filteredPoints.map((point) => ({ day: point.day.slice(5), gross: centsToChartDollars(point.gross_cents), net: centsToChartDollars(point.net_cents) }))}>
                  <XAxis dataKey="day" />
                  <YAxis tickFormatter={(value) => `$${value}`} />
                  <Tooltip formatter={(value) => dollarsFromCents(Math.round(Number(value) * 100))} />
                  <Legend />
                  <Line dataKey="gross" name="Gross USD" stroke="#087F8C" strokeWidth={2} dot={false} />
                  <Line dataKey="net" name="Net before tax USD" stroke="#15803D" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
              )}
            </div>
            <div className="h-64 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]" role="img" aria-label="Net income in US dollars by platform">
              <h2 className="mb-2 text-base font-semibold">Earnings by platform (USD)</h2>
              <ResponsiveContainer width="100%" height="85%">
                <BarChart data={platforms.map((row) => ({ platform: row.platform, net: centsToChartDollars(row.net_cents || 0) }))}>
                  <XAxis dataKey="platform" />
                  <YAxis tickFormatter={(value) => `$${value}`} />
                  <Tooltip formatter={(value) => dollarsFromCents(Math.round(Number(value) * 100))} />
                  <Legend />
                  <Bar dataKey="net" fill="#12304A" radius={[4, 4, 0, 0]} name="Net before tax USD" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map((p) => (
              <div key={p.platform} className="rounded-xl border border-[#E2E8F0] p-3.5 dark:border-[#263548]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">{p.platform.replace("_", " ")}</p>
                <p className="mt-1 text-xl font-bold text-[#12304A] dark:text-white">${p.net || centsToChartDollars(p.net_cents || 0).toFixed(2)}</p>
                <p className="mt-0.5 text-xs text-[#475569]">Net before tax reserve</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          <CollapsibleSection title="Accounting & Model Guidance Details" defaultOpen={false}>
            {guidance && <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{guidance.model} {guidance.disclaimer}</p>}
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">Duplicates excluded: {String(statement.duplicate_count ?? 0)}. Overlap minutes counted once: {String(statement.overlap_minutes ?? 0)}.</p>
          </CollapsibleSection>
        </div>
      </Panel>
    </div>
  );
}

function usd(value: unknown): string {
  if (value == null || value === "") return "—";
  const text = String(value);
  return text.startsWith("$") ? text : `$${text}`;
}

function Stat({ label, value, hint, badge }: { label: string; value: string; hint?: string; badge?: string }) {
  return (
    <div className="kpi-card rounded-xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#087F8C]/50 dark:border-[#263548] dark:bg-[#111C2E]">
      <div className="flex items-center justify-between gap-1">
        <p className="text-sm font-medium text-[#475569] dark:text-[#94A3B8]">{label}</p>
        {badge && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{badge}</span>}
      </div>
      {value === "Loading" ? <div className="skeleton mt-2" aria-busy="true" aria-label={`Loading ${label}`} /> : <p className="mt-1 text-[28px] font-semibold leading-tight text-[#12304A] dark:text-white">{value}</p>}
      {hint && <p className="mt-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">{hint}</p>}
    </div>
  );
}

export function Earnings() {
  const { token } = useAuth();
  const { data, error, loading, reload } = useLoad<{ items: Array<Record<string, string | number>>; total: number }>(token ? "/api/v1/earnings?limit=100" : null);
  const statement = useLoad<Record<string, string>>(token ? "/api/v1/earnings/statement" : null);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [selectedRow, setSelectedRow] = useState<Record<string, string | number> | null>(null);
  const [message, setMessage] = useState("");

  const rows = useMemo(() => {
    const filtered = (data?.items || []).filter(
      (row) =>
        (platform === "all" || row.platform === platform) &&
        (String(row.platform).toLowerCase().includes(query.toLowerCase()) ||
          String(row.payout_reference || "").toLowerCase().includes(query.toLowerCase())),
    );
    return [...filtered].sort((a, b) => {
      if (sortBy === "amount") return Number(b.gross_cents) - Number(a.gross_cents);
      return String(b.started_at).localeCompare(String(a.started_at));
    });
  }, [data?.items, platform, query, sortBy]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  const filteredTotalGross = useMemo(() => rows.reduce((acc, r) => acc + Number(r.gross_cents || 0), 0), [rows]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("file");
    const body = new FormData();
    body.set("file", file as File);
    try {
      const result = await api<{ accepted: number; errors: Array<{ row: number; message: string }> }>("/api/v1/earnings/import", { method: "POST", body }, token);
      setMessage(`Accepted ${result.accepted}. Rejected ${result.errors.length}. ${result.errors.map((item) => `Row ${item.row}: ${item.message}`).join(" ")}`);
      await reload();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Import failed");
    }
  }
  async function addManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/earnings", { method: "POST", body: JSON.stringify({ platform: form.get("platform"), started_at: form.get("started"), ended_at: form.get("ended"), gross_cents: Math.round(Number(form.get("gross")) * 100), payout_reference: form.get("reference") }) }, token);
    setMessage("Manual earning saved.");
    await reload();
  }
  return (
    <Panel title="Earnings ledger" subtitle="Filter, sort, and inspect your multi-platform payout records without clutter">
      {error && <ErrorText error={error} />}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#263548] dark:bg-[#111C2E]">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">Statement Gross</p>
          <p className="text-xl font-bold text-[#12304A] dark:text-white">{statement.loading || !statement.data ? "…" : `$${statement.data.gross}`}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#263548] dark:bg-[#111C2E]">
          <p className="text-xs text-[#475569] dark:text-[#94A3B8]">Operating Costs</p>
          <p className="text-xl font-bold text-[#B45309]">{statement.loading || !statement.data ? "…" : `$${statement.data.operating_expenses}`}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">Estimated Take-Home (True Net)</p>
          <p className="text-xl font-bold text-emerald-900 dark:text-emerald-200">{statement.loading || !statement.data ? "…" : `$${statement.data.true_net}`}</p>
        </div>
      </div>
      <p className="sr-only">{statement.loading || !statement.data ? "Loading the statement…" : `Gross $${statement.data.gross}. Operating costs $${statement.data.operating_expenses}. Estimated take-home $${statement.data.true_net}.`}</p>

      <div className="mb-4">
        <CollapsibleSection title="Import CSV or Add Manual Earning Entry" badge="Actions" defaultOpen={false}>
          <div className="space-y-4">
            <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#263548]">
              <input aria-label="Earnings CSV" type="file" name="file" accept=".csv" required className="text-sm" />
              <button className="rounded-lg bg-[#12304A] px-3 py-1.5 text-sm font-medium text-white" type="submit">Import CSV</button>
            </form>
            <form onSubmit={addManual} className="grid gap-2 md:grid-cols-5">
              <select name="platform" aria-label="New platform" className="rounded border px-2 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]">{["uber", "lyft", "doordash", "instacart", "amazon_flex"].map((name) => <option key={name}>{name}</option>)}</select>
              <input name="started" type="datetime-local" required aria-label="Start" className="rounded border px-2 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
              <input name="ended" type="datetime-local" required aria-label="End" className="rounded border px-2 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
              <input name="gross" type="number" min="0" step="0.01" placeholder="Gross USD" required aria-label="Gross dollars" className="rounded border px-2 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
              <button className="rounded-lg border border-[#12304A] px-3 py-1.5 text-sm font-medium text-[#12304A] hover:bg-[#F8FAFC] dark:border-[#38BDF8] dark:text-[#38BDF8]" type="submit">Add row</button>
            </form>
          </div>
        </CollapsibleSection>
      </div>

      <div className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#263548] dark:bg-[#111C2E]">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Search platform" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Filter platform or reference…" className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#162235]" />
          <select aria-label="Platform" value={platform} onChange={(event) => { setPlatform(event.target.value); setPage(1); }} className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#162235]">
            <option value="all">All platforms</option>
            {["uber", "lyft", "doordash", "instacart", "amazon_flex"].map((name) => <option key={name}>{name}</option>)}
          </select>
          <select aria-label="Sort earnings" value={sortBy} onChange={(e) => setSortBy(e.target.value as "date" | "amount")} className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#162235]">
            <option value="date">Newest first</option>
            <option value="amount">Highest gross first</option>
          </select>
        </div>
        <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
          {rows.length} shifts · Filtered sum: <strong className="text-[#12304A] dark:text-white">{dollarsFromCents(filteredTotalGross)}</strong>
        </span>
      </div>

      {message && <p className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">{message}</p>}
      {loading && <p>Loading earnings…</p>}
      {!loading && rows.length === 0 && <p>No earnings match this filter. Import a CSV or add a row.</p>}

      {selectedRow && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#087F8C] bg-[#F0FDFA] p-3 text-sm dark:bg-[#112233]">
          <div>
            <span className="font-semibold capitalize text-[#12304A] dark:text-white">{selectedRow.platform}</span> · Shift started {String(selectedRow.started_at).slice(0, 16)} · Gross <strong>${(Number(selectedRow.gross_cents) / 100).toFixed(2)}</strong> · Status: <span className="uppercase">{selectedRow.payout_status}</span> · Ref: <code>{selectedRow.payout_reference || "N/A"}</code>
          </div>
          <button type="button" onClick={() => setSelectedRow(null)} className="rounded border border-[#087F8C] px-2 py-0.5 text-xs font-medium text-[#087F8C]">Close detail</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#263548]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs uppercase text-[#64748B] dark:bg-[#111C2E]">
            <tr><th className="px-3 py-2.5">Platform</th><th className="px-3 py-2.5">Start</th><th className="px-3 py-2.5">Gross</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Reference</th></tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr
                key={String(row.id)}
                onClick={() => setSelectedRow(row)}
                className="cursor-pointer border-t border-[#E2E8F0] transition hover:bg-[#F8FAFC] dark:border-[#263548] dark:hover:bg-[#182538]"
              >
                <td className="px-3 py-2.5 font-medium">{row.platform}</td>
                <td className="px-3 py-2.5">{String(row.started_at).slice(0, 16)}</td>
                <td className="px-3 py-2.5 font-semibold text-[#12304A] dark:text-white">${(Number(row.gross_cents) / 100).toFixed(2)}</td>
                <td className="px-3 py-2.5"><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{row.payout_status}</span></td>
                <td className="px-3 py-2.5 font-mono text-xs text-[#475569] dark:text-[#94A3B8]">{row.payout_reference}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationBar total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </Panel>
  );
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function Shifts() {
  const { token } = useAuth();
  const [dailyHours, setDailyHours] = useState(8);
  const [weeklyHours, setWeeklyHours] = useState(36);
  const [selectedDay, setSelectedDay] = useState<number | "all">("all");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  async function run() {
    setError("");
    setRunning(true);
    try {
      setResult(await api("/api/v1/schedule/optimize", { method: "POST", body: JSON.stringify({ daily_hours: dailyHours, weekly_hours: weeklyHours }) }, token));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Optimizer failed");
    } finally {
      setRunning(false);
    }
  }
  const chosen = (result?.chosen || []) as Array<Record<string, string | number>>;
  const filteredChosen = selectedDay === "all" ? chosen : chosen.filter((item) => Number(item.day) === selectedDay);

  const slotsByDay = useMemo(() => {
    const map: Record<number, Array<Record<string, string | number>>> = {};
    for (const slot of chosen) {
      const d = Number(slot.day);
      if (!map[d]) map[d] = [];
      map[d].push(slot);
    }
    return map;
  }, [chosen]);

  return (
    <Panel title="Shift optimizer" subtitle="Configure your daily & weekly fatigue limits and generate an OR-Tools rested schedule">
      <div className="mb-4 grid gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3 dark:border-[#263548] dark:bg-[#111C2E]">
        <label className="text-sm font-medium">
          Max Daily Hours: <strong className="text-[#087F8C]">{dailyHours}h</strong>
          <input type="range" min="4" max="12" value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} className="mt-1.5 block w-full accent-[#087F8C]" />
        </label>
        <label className="text-sm font-medium">
          Target Weekly Hours: <strong className="text-[#087F8C]">{weeklyHours}h</strong>
          <input type="range" min="12" max="60" step="2" value={weeklyHours} onChange={(e) => setWeeklyHours(Number(e.target.value))} className="mt-1.5 block w-full accent-[#12304A]" />
        </label>
        <div className="flex items-end">
          <button className="w-full rounded-lg bg-[#087F8C] px-4 py-2 font-medium text-white shadow-sm transition hover:opacity-95 disabled:opacity-50" type="button" disabled={running} onClick={run}>
            {running ? "Optimizing week…" : "Build a rested week"}
          </button>
        </div>
      </div>

      {error && <ErrorText error={error} />}
      {result && (
        <div className="mt-4 space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]"><p className="text-xs text-[#475569]">Solver Status</p><p className="text-lg font-bold capitalize text-[#12304A] dark:text-white">{String(result.status)}</p></div>
            <div className="rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]"><p className="text-xs text-[#475569]">Optimized Objective</p><p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">${String(result.objective)}</p></div>
            <div className="rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]"><p className="text-xs text-[#475569]">Baseline Comparison</p><p className="text-lg font-bold text-[#475569]">${String(result.baseline)}</p></div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30"><p className="text-xs text-emerald-800 dark:text-emerald-300">Net Improvement</p><p className="text-lg font-bold text-emerald-900 dark:text-emerald-200">{String(result.improvement)}</p></div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] p-4 dark:border-[#263548]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-[#12304A] dark:text-white">Weekly Shift Calendar ({chosen.length} slots scheduled)</h2>
              <div className="flex flex-wrap gap-1">
                <button type="button" onClick={() => setSelectedDay("all")} className={`rounded px-2 py-1 text-xs font-medium ${selectedDay === "all" ? "bg-[#12304A] text-white" : "border border-[#E2E8F0]"}`}>All Days</button>
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDay(d)}
                    className={`rounded px-2 py-1 text-xs font-medium ${selectedDay === d ? "bg-[#087F8C] text-white" : "border border-[#E2E8F0]"}`}
                  >
                    {DAY_NAMES[d] || `D${d}`} ({slotsByDay[d]?.length || 0})
                  </button>
                ))}
              </div>
            </div>
            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3">
              {filteredChosen.map((item, index) => (
                <div key={index} className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#263548] dark:bg-[#111C2E]">
                  <div>
                    <span className="font-semibold text-[#12304A] dark:text-white">{DAY_NAMES[Number(item.day)] || `Day ${item.day}`}</span> · {item.hour}:00
                    <span className="ml-1.5 rounded bg-white px-1.5 py-0.5 text-xs font-medium capitalize text-[#087F8C] dark:bg-[#162235]">{item.platform}</span>
                  </div>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">${item.expected_slot_dollars}</span>
                </div>
              ))}
            </div>
          </div>

          <CollapsibleSection title="Solver Constraints & Fatigue Safety Rules" defaultOpen={false}>
            <p className="mb-2 font-medium text-[#087F8C]">{String(result.safety_note)}</p>
            <ul className="list-disc space-y-1 pl-5 text-xs text-[#475569] dark:text-[#94A3B8]">{((result.constraints || []) as string[]).map((item) => <li key={item}>{item}</li>)}</ul>
          </CollapsibleSection>
        </div>
      )}
    </Panel>
  );
}

export function Expenses() {
  const { token } = useAuth();
  const { data, error, reload } = useLoad<{ items: Array<Record<string, string | number | boolean>> }>(token ? "/api/v1/expenses" : null);
  const [note, setNote] = useState("");
  const [filterType, setFilterType] = useState<"all" | "business" | "personal">("all");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/expenses", { method: "POST", body: JSON.stringify({ category: form.get("category"), amount_cents: Number(form.get("amount")), occurred_on: form.get("date"), business_use: form.get("business") === "on", note: form.get("note") }) }, token);
    setNote("Expense saved and updated.");
    await reload();
  }
  const items = (data?.items || []).filter((row) => filterType === "all" || (filterType === "business" ? row.business_use : !row.business_use));
  const totalCents = items.reduce((sum, r) => sum + Number(r.amount_cents || 0), 0);

  return (
    <Panel title="Expenses" subtitle="Track deductible business operating expenses versus personal costs">
      {error && <ErrorText error={error} />}
      <div className="mb-4">
        <CollapsibleSection title="Record a New Expense" badge="Add" defaultOpen={true}>
          <form onSubmit={onSubmit} className="grid gap-2.5 sm:grid-cols-2">
            <input name="category" required placeholder="Category (e.g., fuel, maintenance)" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
            <input name="amount" required type="number" min="1" placeholder="Amount in cents (e.g. 2500 = $25.00)" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
            <input name="date" required type="date" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
            <label className="flex items-center gap-2 text-sm"><input name="business" type="checkbox" defaultChecked /> Business use (tax-deductible eligible)</label>
            <input name="note" placeholder="Note or receipt description" className="rounded-lg border px-2.5 py-1.5 text-sm sm:col-span-2 dark:border-[#263548] dark:bg-[#111C2E]" />
            <button className="rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-white sm:w-fit" type="submit">Add expense</button>
          </form>
        </CollapsibleSection>
      </div>
      {note && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{note}</p>}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(["all", "business", "personal"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${filterType === t ? "bg-[#12304A] text-white" : "border border-[#E2E8F0]"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-[#475569]">Total shown: <strong>{dollarsFromCents(totalCents)}</strong> ({items.length} items)</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((row) => (
          <div key={String(row.id)} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 text-sm dark:border-[#263548]">
            <div>
              <p className="font-semibold capitalize text-[#12304A] dark:text-white">{String(row.category)}</p>
              <p className="text-xs text-[#475569]">{row.business_use ? "business" : "personal"} · {String(row.parse_status)}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#12304A] dark:text-white">{dollarsFromCents(Number(row.amount_cents || 0))}</p>
              <p className="text-[11px] text-[#64748B]">{row.amount_cents} cents</p>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function Tax() {
  const { token } = useAuth();
  const { data, error, reload } = useLoad<Record<string, unknown>>(token ? "/api/v1/tax" : null);
  const [method, setMethod] = useState("mileage");
  async function save(next: string) {
    setMethod(next);
    await api("/api/v1/tax/method", { method: "PUT", body: JSON.stringify({ method: next }) }, token);
    await reload();
  }
  const assumptions = (data?.assumptions || []) as string[];
  const activeMethod = String(data?.method || method);
  return (
    <Panel title="Tax reserve" subtitle="Compare standard mileage vs. actual cost deduction methods">
      {error && <ErrorText error={error} />}
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm text-[#92400E]">{String(data?.disclaimer || "Educational estimate. Not a tax return.")}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Stat label="Method" value={activeMethod} hint="Mileage and actual vehicle costs are not deducted together" />
        <Stat label="Self-employment estimate" value={data ? `$${data.self_employment_tax}` : "Loading"} hint="Uses the published 15.3% rate when the jurisdiction is US" />
        <Stat label="Income-tax reserve" value={data ? `$${data.income_tax_reserve}` : "Loading"} hint="Flat demo rate, not an IRS bracket" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${activeMethod === "mileage" ? "border-[#12304A] bg-[#12304A] text-white" : "border-[#E2E8F0]"}`} onClick={() => save("mileage")}>Mileage method</button>
        <button type="button" className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${activeMethod === "actual" ? "border-[#12304A] bg-[#12304A] text-white" : "border-[#E2E8F0]"}`} onClick={() => save("actual")}>Actual cost method</button>
      </div>
      <div className="mt-4">
        <CollapsibleSection title="Tax Calculation Assumptions" badge={assumptions.length} defaultOpen={true}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[#475569] dark:text-[#94A3B8]">{assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
        </CollapsibleSection>
      </div>
    </Panel>
  );
}

export function Remittance() {
  const { token } = useAuth();
  const [amountInput, setAmountInput] = useState("200");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  async function compareAmount(dollars: number) {
    setError("");
    try {
      setResult(await api("/api/v1/remittance/compare", { method: "POST", body: JSON.stringify({ amount_cents: Math.round(dollars * 100) }) }, token));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quote failed");
    }
  }
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dollars = Number(new FormData(event.currentTarget).get("amount"));
    await compareAmount(dollars);
  }
  const quotes = (result?.quotes || []) as Array<Record<string, string | number | boolean>>;
  const bestQuoteCode = useMemo(() => {
    if (quotes.length === 0) return "";
    return [...quotes].sort((a, b) => Number(b.recipient_minor) - Number(a.recipient_minor))[0]?.provider_code;
  }, [quotes]);

  return (
    <Panel title="Remittance simulation" subtitle="Compare cross-border transfer fees, delivery speed, and net recipient payout">
      <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-[#92400E]">Simulation only. No transfer is sent. The exchange rate is a labeled demo assumption.</p>
      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={onSubmit} className="flex items-center gap-2">
          <label className="text-sm font-medium">USD
            <input name="amount" type="number" min="1" step="0.01" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} className="ml-2 w-28 rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
          </label>
          <button className="rounded-lg bg-ink px-4 py-1.5 text-sm font-medium text-white" type="submit">Compare</button>
        </form>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[#475569]">Quick presets:</span>
          {[100, 200, 500, 1000].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => { setAmountInput(String(preset)); compareAmount(preset); }}
              className="rounded-md border border-[#E2E8F0] px-2 py-1 font-medium hover:border-[#087F8C]"
            >
              ${preset}
            </button>
          ))}
        </div>
      </div>
      {error && <ErrorText error={error} />}
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {quotes.map((quote) => {
          const isBest = quote.provider_code === bestQuoteCode;
          return (
            <div key={String(quote.provider_code)} className={`rounded-xl border p-4 ${isBest ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20" : "border-[#E2E8F0] dark:border-[#263548]"}`}>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-[#12304A] dark:text-white">{String(quote.provider_name)}</h2>
                {isBest && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">Best Payout</span>}
              </div>
              <p className="mt-2 text-lg font-bold text-[#087F8C]">{(Number(quote.recipient_minor) / 100).toLocaleString()} {String(quote.recipient_currency)}</p>
              <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
                Fee: <strong>{dollarsFromCents(Number(quote.fee_cents))}</strong> ({quote.fee_cents} cents) · Delivery: ~{quote.delivery_hours}h
              </p>
              <p className="mt-1 text-xs text-[#64748B]">{String(quote.rate_label)}</p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function Career() {
  const { token } = useAuth();
  const { data, error } = useLoad<Record<string, unknown>>(token ? "/api/v1/career" : null);
  const options = (data?.options || []) as Array<Record<string, string | number | boolean>>;
  const checklist = (data?.credential_checklist || []) as string[];
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const completedCount = Object.values(checked).filter(Boolean).length;

  return (
    <Panel title="Career studio" subtitle="Plan upskilling study blocks and track your transition checklist">
      {error && <ErrorText error={error} />}
      <div className="mb-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#263548] dark:bg-[#111C2E]">
        <p className="font-medium text-[#12304A] dark:text-white">{String(data?.runway_note || "")}</p>
        <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">Weekly study target: <strong>{String(data?.weekly_study_hours ?? "loading")} hours</strong>. These hours can be blocked on the shift planner.</p>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {options.map((item) => (
          <article key={String(item.code)} className="rounded-xl border border-[#E2E8F0] p-4 transition hover:border-[#087F8C] dark:border-[#263548]">
            <h2 className="font-semibold text-[#12304A] dark:text-white">{item.title}</h2>
            <p className="mt-1 text-sm font-medium text-[#087F8C]">Illustrative range ${item.salary_low}–${item.salary_high}</p>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">{item.salary_label}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-[#E2E8F0] p-4 dark:border-[#263548]">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#12304A] dark:text-white">Interactive Credential Checklist</h2>
          <span className="text-xs text-[#475569]">{completedCount} of {checklist.length} checked</span>
        </div>
        <ul className="space-y-2 text-sm">
          {checklist.map((item) => (
            <li key={item}>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={Boolean(checked[item])}
                  onChange={(e) => setChecked((prev) => ({ ...prev, [item]: e.target.checked }))}
                  className="rounded accent-[#087F8C]"
                />
                <span className={checked[item] ? "line-through opacity-60" : ""}>{item}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

export function Copilot() {
  const { token } = useAuth();
  const [messages, setMessages] = useState<Array<{ role: string; text: string }>>([]);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const prompts = [
    "How much did I actually earn?",
    "Which shift should I work?",
    "Why was this transaction flagged?",
    "How much can I allocate to savings?",
    "What is a monthly-style income range?",
    "How can I plan a family remittance?",
  ];
  async function ask(text: string) {
    if (!text.trim()) return;
    setError("");
    setAsking(true);
    setMessages((current) => [...current, { role: "you", text }]);
    try {
      const result = await api<{ answer: string }>("/api/v1/copilot/chat", { method: "POST", body: JSON.stringify({ message: text }) }, token);
      setMessages((current) => [...current, { role: "assistant", text: result.answer }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The assistant could not answer");
    } finally {
      setAsking(false);
    }
  }
  return (
    <Panel
      title="AI assistant"
      subtitle="Ask questions about your true net income, shifts, remittances, or risk flags"
      actions={messages.length > 0 ? <button type="button" onClick={() => setMessages([])} className="rounded border px-2.5 py-1 text-xs">Clear chat</button> : undefined}
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {prompts.map((prompt) => (
          <button key={prompt} type="button" className="rounded-full border border-line bg-[#F8FAFC] px-3 py-1.5 text-left text-xs font-medium transition hover:border-[#087F8C] hover:bg-[#F0FDFA] dark:border-[#263548] dark:bg-[#111C2E]" onClick={() => ask(prompt)}>
            {prompt}
          </button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); const input = event.currentTarget.elements.namedItem("q") as HTMLInputElement; ask(input.value); input.value = ""; }}>
        <input name="q" aria-label="Question" placeholder="Type a financial or shift question…" className="w-full rounded-lg border border-line px-3 py-2 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
        <button className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={asking} type="submit">{asking ? "…" : "Ask"}</button>
      </form>
      {error && <ErrorText error={error} />}
      <ol className="mt-4 space-y-2.5 text-sm">
        {messages.map((item, index) => (
          <li key={index} className={`rounded-xl border p-3 ${item.role === "you" ? "border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#263548] dark:bg-[#111C2E]" : "border-[#087F8C]/30 bg-[#F0FDFA]/60 dark:bg-[#112233]"}`}>
            <span className="font-semibold text-[#12304A] dark:text-white">{item.role === "you" ? "You" : "GigPulse"}: </span>
            {item.text}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function Memory() {
  const { token } = useAuth();
  const { data, error, loading, reload } = useLoad<Record<string, string | number>>(token ? "/api/v1/preferences" : null);
  const [note, setNote] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/preferences", { method: "PUT", body: JSON.stringify({ language: form.get("language"), savings_goal_cents: Number(form.get("goal")), work_note: form.get("work"), vehicle_note: form.get("vehicle"), remittance_note: form.get("remit"), career_note: form.get("career") }) }, token);
    setNote("Preferences saved.");
    await reload();
  }
  return (
    <Panel title="Account memory" subtitle="Personalize your savings targets, vehicle profile, and family remittance context">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading saved preferences…</p>}
      <form key={String(data?.savings_goal_cents ?? "new")} onSubmit={onSubmit} className="grid gap-3.5 md:grid-cols-2">
        <label className="text-sm font-medium">Language<select name="language" defaultValue={String(data?.language || "en")} className="mt-1 block w-full rounded-lg border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]"><option value="en">English</option><option value="bn">Bangla</option><option value="es">Spanish</option></select></label>
        <label className="text-sm font-medium">Savings goal in cents<input name="goal" type="number" min="0" defaultValue={Number(data?.savings_goal_cents || 50000)} className="mt-1 block w-full rounded-lg border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" /></label>
        <label className="text-sm font-medium">Work preferences<input name="work" defaultValue={String(data?.work_note || "")} className="mt-1 block w-full rounded-lg border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" /></label>
        <label className="text-sm font-medium">Vehicle<input name="vehicle" defaultValue={String(data?.vehicle_note || "")} className="mt-1 block w-full rounded-lg border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" /></label>
        <label className="text-sm font-medium">Remittance goal<input name="remit" defaultValue={String(data?.remittance_note || "")} className="mt-1 block w-full rounded-lg border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" /></label>
        <label className="text-sm font-medium">Career goal<input name="career" defaultValue={String(data?.career_note || "")} className="mt-1 block w-full rounded-lg border px-2.5 py-1.5 dark:border-[#263548] dark:bg-[#111C2E]" /></label>
        <div className="flex gap-2 md:col-span-2">
          <button className="rounded-lg bg-navy px-4 py-1.5 text-sm font-medium text-white" type="submit">Save</button>
          <button type="button" className="rounded-lg border px-3 py-1.5 text-sm" onClick={async () => { await api("/api/v1/preferences/reset", { method: "POST" }, token); setNote("Demo preferences reset."); await reload(); }}>Reset</button>
        </div>
      </form>
      {note && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{note}</p>}
    </Panel>
  );
}

export function Transactions() {
  const { token } = useAuth();
  const { data, error, loading } = useLoad<{ items: Array<Record<string, string | number | boolean | null>> }>(token ? "/api/v1/transactions?limit=50" : null);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [query, setQuery] = useState("");
  const [bandFilter, setBandFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  async function open(id: string) {
    setSelected(await api(`/api/v1/transactions/${id}`, {}, token));
  }
  const rows = useMemo(() => {
    return (data?.items || []).filter(
      (row) =>
        (bandFilter === "all" || String(row.band || "clear") === bandFilter) &&
        (String(row.channel).toLowerCase().includes(query.toLowerCase()) || String(row.id).includes(query)),
    );
  }, [data?.items, bandFilter, query]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  return (
    <Panel title="Transaction monitoring" subtitle="Click any transaction score badge to inspect ML probability, anomaly score, and SHAP feature explanations">
      {error && <ErrorText error={error} />}
      <p className="mb-3 text-sm text-[#64748B] dark:text-[#94A3B8]">Synthetic events only. A score requests review. It is not a finding of fraud. Fraud probability and review priority are different numbers.</p>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Search transactions" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search channel or id" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
          <div className="flex flex-wrap gap-1">
            {["all", "clear", "low", "moderate", "high", "critical"].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => { setBandFilter(b); setPage(1); }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${bandFilter === b ? "bg-[#12304A] text-white dark:bg-[#087F8C]" : "border border-[#E2E8F0] dark:border-[#263548]"}`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
        <span className="text-xs text-[#475569]">{rows.length} matching events</span>
      </div>

      {loading && <p>Loading transactions…</p>}
      {!loading && rows.length === 0 && <p>No synthetic transactions are stored for this account yet. Use the analyst replay control to create one.</p>}

      {selected && (
        <aside className="mb-4 rounded-xl border-2 border-[#087F8C] bg-[#F8FAFC] p-4 shadow-card dark:bg-[#111C2E]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#12304A] dark:text-white">Transaction inspector</h2>
            <button type="button" className="rounded-lg border bg-white px-2.5 py-1 text-xs font-medium dark:bg-[#162235]" onClick={() => setSelected(null)}>Close</button>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <div className="rounded-lg border bg-white p-2.5 dark:border-[#263548] dark:bg-[#162235]">
              <p className="text-xs text-[#475569]">Fraud probability</p>
              <p className="text-lg font-bold text-[#12304A] dark:text-white">{String(selected.fraud_probability)}</p>
            </div>
            <div className="rounded-lg border bg-white p-2.5 dark:border-[#263548] dark:bg-[#162235]">
              <p className="text-xs text-[#475569]">Anomaly score</p>
              <p className="text-lg font-bold text-[#12304A] dark:text-white">{String(selected.anomaly_score)}</p>
            </div>
            <div className="rounded-lg border bg-white p-2.5 dark:border-[#263548] dark:bg-[#162235]">
              <p className="text-xs text-[#475569]">Review priority</p>
              <p className="text-lg font-bold text-[#087F8C]">{String(selected.review_priority)}</p>
            </div>
            <div className="rounded-lg border bg-white p-2.5 dark:border-[#263548] dark:bg-[#162235]">
              <p className="text-xs text-[#475569]">Recommended Action</p>
              <p className="text-lg font-bold uppercase text-[#12304A] dark:text-white">{String(selected.action)}</p>
            </div>
          </div>
          <p className="sr-only">Fraud probability {String(selected.fraud_probability)}. Anomaly {String(selected.anomaly_score)}. Review priority {String(selected.review_priority)}. Action {String(selected.action)}.</p>
          <p className="mt-2 text-xs text-[#475569]">Model {String(selected.model_version)}. Policy {String(selected.policy_version)}.</p>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border bg-white p-3 dark:border-[#263548] dark:bg-[#162235]">
              <p className="mb-1.5 text-xs font-semibold uppercase text-[#475569]">Triggered Rules</p>
              <ul className="space-y-1 text-sm">
                {((selected.triggered_rules || []) as Array<{ name: string }>).length === 0 ? <li className="text-xs text-[#64748B]">No heuristic rules triggered</li> : ((selected.triggered_rules || []) as Array<{ name: string }>).map((rule) => <li key={rule.name} className="rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">Rule: {rule.name}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border bg-white p-3 dark:border-[#263548] dark:bg-[#162235]">
              <p className="mb-1.5 text-xs font-semibold uppercase text-[#475569]">SHAP Feature Contributions</p>
              <ul className="space-y-1.5 text-xs">
                {((selected.shap || []) as Array<{ feature: string; contribution: number; direction: string }>).map((item) => {
                  const pct = Math.min(100, Math.abs(item.contribution) * 200);
                  return (
                    <li key={item.feature}>
                      <div className="flex justify-between">
                        <span className="font-mono">{item.feature}</span>
                        <span className="font-semibold">{item.contribution.toFixed(3)} ({item.direction})</span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                        <div className={item.contribution >= 0 ? "h-full bg-amber-600" : "h-full bg-teal-600"} style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          <p className="mt-2 text-xs text-[#475569]">{String(selected.disclaimer)}</p>
        </aside>
      )}

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#263548]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs uppercase text-[#64748B] dark:bg-[#111C2E]">
            <tr><th className="px-3 py-2.5">When</th><th className="px-3 py-2.5">Channel</th><th className="px-3 py-2.5">Amount</th><th className="px-3 py-2.5">Score</th><th className="px-3 py-2.5">Status</th></tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={String(row.id)} className="border-t border-[#E2E8F0] transition hover:bg-[#F8FAFC] dark:border-[#263548] dark:hover:bg-[#182538]">
                <td className="px-3 py-2.5">{String(row.occurred_at).slice(0, 16)}</td>
                <td className="px-3 py-2.5 font-medium">{row.channel}</td>
                <td className="px-3 py-2.5 font-semibold">${(Number(row.amount_cents) / 100).toFixed(2)}</td>
                <td className="px-3 py-2.5"><button type="button" className="underline" onClick={() => open(String(row.id))}><RiskBadge band={String(row.band || "clear")} /></button></td>
                <td className="px-3 py-2.5">{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationBar total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </Panel>
  );
}

export function Alerts() {
  const { token } = useAuth();
  const { data, error, loading, reload } = useLoad<{ items: Array<Record<string, string | number>> }>(token ? "/api/v1/alerts" : null);
  const [severity, setSeverity] = useState("all");
  const [message, setMessage] = useState("");
  const rows = (data?.items || []).filter((row) => severity === "all" || row.severity === severity);
  async function openCase(alertId: string) {
    const created = await api<{ id: string }>("/api/v1/cases", { method: "POST", body: JSON.stringify({ alert_id: alertId, title: "Investigation from selected alert" }) }, token);
    setMessage(`Case ${created.id} opened for alert ${alertId}.`);
    await reload();
  }
  return (
    <Panel title="Fraud alerts" subtitle="Triage flagged synthetic alerts by severity and escalate to investigation cases">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading alerts…</p>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium">Severity
          <select value={severity} onChange={(event) => setSeverity(event.target.value)} className="ml-2 rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]">
            <option value="all">All</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="critical">Critical</option>
          </select>
        </label>
        <span className="text-xs text-[#475569]">{rows.length} alerts shown</span>
      </div>
      {message && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
      {!loading && rows.length === 0 && <p className="mt-3">No alerts match this filter.</p>}
      <div className="mt-3 overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#263548]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs uppercase text-[#475569] dark:bg-[#111C2E]">
            <tr><th className="px-3 py-2.5">When</th><th className="px-3 py-2.5">Severity</th><th className="px-3 py-2.5">Score</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Action</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)} className="border-t border-[#E2E8F0] transition hover:bg-[#F8FAFC] dark:border-[#263548] dark:hover:bg-[#182538]">
                <td className="px-3 py-2.5">{String(row.created_at).slice(0, 16)}</td>
                <td className="px-3 py-2.5"><RiskBadge band={String(row.severity)} /></td>
                <td className="px-3 py-2.5 font-semibold">{row.risk_score}</td>
                <td className="px-3 py-2.5 capitalize">{row.status}</td>
                <td className="px-3 py-2.5"><button type="button" className="rounded-lg border border-[#12304A] px-2.5 py-1 text-xs font-medium text-[#12304A] hover:bg-[#12304A] hover:text-white dark:border-[#38BDF8] dark:text-[#38BDF8]" onClick={() => openCase(String(row.id))}>Create case</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function Cases() {
  const { token } = useAuth();
  const alerts = useLoad<{ items: Array<Record<string, string>> }>(token ? "/api/v1/alerts" : null);
  const cases = useLoad<{ items: Array<Record<string, string | boolean>> }>(token ? "/api/v1/cases" : null);
  const [alertId, setAlertId] = useState("");
  const [active, setActive] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  async function createCase() {
    setError("");
    const id = alertId || alerts.data?.items?.[0]?.id;
    if (!id) { setError("Choose an alert first."); return; }
    try {
      const created = await api<{ id: string }>("/api/v1/cases", { method: "POST", body: JSON.stringify({ alert_id: id, title: "Selected alert investigation" }) }, token);
      setActive(created.id);
      setInfo(`Opened ${created.id}.`);
      await cases.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open a case");
    }
  }
  async function addNote() {
    if (!active || !note.trim()) return;
    await api(`/api/v1/cases/${active}/notes`, { method: "POST", body: JSON.stringify({ body: note }) }, token);
    setNote("");
    setInfo("Note saved.");
  }
  async function move(status: string, decision: string) {
    if (!active) return;
    const updated = await api<{ status: string }>(`/api/v1/cases/${active}`, { method: "PATCH", body: JSON.stringify({ status, decision }) }, token);
    setInfo(`Status is now ${updated.status}.`);
    await cases.reload();
  }
  const groups = ["new", "under_review", "escalated", "false_positive", "confirmed_issue", "closed"];
  return (
    <Panel title="Investigations" subtitle="Kanban-style workflow board for analyst review and case resolution">
      {(alerts.error || cases.error) && <ErrorText error={alerts.error || cases.error} />}
      {error && <ErrorText error={error} />}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#263548] dark:bg-[#111C2E]">
        <select aria-label="Alert" value={alertId} onChange={(event) => setAlertId(event.target.value)} className="rounded-lg border bg-white px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#162235]">
          <option value="">Select an alert</option>
          {(alerts.data?.items || []).map((row) => <option key={row.id} value={row.id}>{row.severity} · {row.risk_score} · {row.id.slice(0, 8)}</option>)}
        </select>
        <button type="button" className="rounded-lg bg-[#12304A] px-3 py-1.5 text-sm font-medium text-white" onClick={createCase}>Create case</button>
      </div>

      {active && (
        <div className="mt-4 rounded-xl border-2 border-[#087F8C] bg-[#F0FDFA]/40 p-4 dark:bg-[#112233]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Selected case <code>{active}</code>. Decisions are not used as model ground truth.</p>
            <button type="button" onClick={() => setActive("")} className="text-xs underline">Close Drawer</button>
          </div>
          <textarea aria-label="Investigation note" placeholder="Write analyst investigation notes…" value={note} onChange={(event) => setNote(event.target.value)} className="mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-[#263548] dark:bg-[#162235]" />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="rounded-lg bg-[#12304A] px-3 py-1.5 text-xs font-medium text-white" onClick={addNote}>Save note</button>
            <button type="button" className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium dark:bg-[#162235]" onClick={() => move("under_review", "Review started.")}>Under review</button>
            <button type="button" className="rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800" onClick={() => move("false_positive", "Legitimate activity in the synthetic demo.")}>Resolve as legitimate</button>
            <button type="button" className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium dark:bg-[#162235]" onClick={() => move("closed", "Closed after review.")}>Close</button>
          </div>
        </div>
      )}
      {info && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800">{info}</p>}

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {groups.map((status) => {
          const groupCases = (cases.data?.items || []).filter((row) => row.status === status);
          return (
            <section key={status} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#263548] dark:bg-[#111C2E]">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">{status.replaceAll("_", " ")}</h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[#12304A] dark:bg-[#162235] dark:text-white">{groupCases.length}</span>
              </div>
              <ul className="space-y-1.5">
                {groupCases.map((row) => (
                  <li key={String(row.id)}>
                    <button
                      type="button"
                      className={`w-full rounded-lg border px-2.5 py-2 text-left text-sm transition ${active === String(row.id) ? "border-[#087F8C] bg-[#F0FDFA] font-semibold dark:bg-[#162235]" : "border-[#E2E8F0] bg-white hover:border-[#087F8C] dark:border-[#263548] dark:bg-[#162235]"}`}
                      onClick={() => setActive(String(row.id))}
                    >
                      <span className="underline">{row.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Panel>
  );
}

export function Rules() {
  const { data, error, loading } = useLoad<{ items: Array<Record<string, string | number | boolean | Record<string, unknown>>> }>("/api/v1/rules");
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const rows = (data?.items || []).filter(
    (row) =>
      (severityFilter === "all" || String(row.severity) === severityFilter) &&
      (String(row.name).toLowerCase().includes(query.toLowerCase()) || String(row.description).toLowerCase().includes(query.toLowerCase())),
  );
  return (
    <Panel title="Rule engine" subtitle="Heuristic fraud & payout velocity rules evaluated alongside ML models">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading rules…</p>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Search rules" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search rules" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
          <select aria-label="Filter severity" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]">
            <option value="all">All severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <span className="text-xs text-[#475569]">{rows.length} rules</span>
      </div>
      {!loading && !error && rows.length === 0 && <p>No rules matched. An administrator demo can confirm the rule catalog is seeded.</p>}
      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#263548]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs uppercase text-[#475569] dark:bg-[#111C2E]">
            <tr><th className="px-3 py-2.5">Name</th><th className="px-3 py-2.5">Version</th><th className="px-3 py-2.5">Severity</th><th className="px-3 py-2.5">Weight</th><th className="px-3 py-2.5">Active</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)} className="border-t border-[#E2E8F0] dark:border-[#263548]">
                <td className="px-3 py-2.5 font-medium">{String(row.name)}<p className="text-xs font-normal text-[#475569] dark:text-[#94A3B8]">{String(row.description)}</p></td>
                <td className="px-3 py-2.5">{String(row.version)}</td>
                <td className="px-3 py-2.5"><RiskBadge band={String(row.severity)} /></td>
                <td className="px-3 py-2.5 font-mono">{String(row.weight)}</td>
                <td className="px-3 py-2.5">{row.active ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function Models() {
  const { data, error, loading } = useLoad<{ items: Array<{ id: string; task: string; algorithm: string; status: string; sha256: string; metrics: Record<string, unknown>; feature_schema: string[] }> }>("/api/v1/models");
  return (
    <Panel title="Model registry" subtitle="Registered champion models, artifact hashes, and expandable feature schemas">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading the registry…</p>}
      {!loading && (data?.items || []).length === 0 && <p>No champion is registered yet. Train artifacts must be present at startup.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {(data?.items || []).map((row) => (
          <article key={row.id} className="rounded-xl border border-[#E2E8F0] p-4 dark:border-[#263548]">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-[#12304A] dark:text-white">{row.task}: {row.algorithm}</h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">{row.status}</span>
            </div>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">Status {row.status}. Features {row.feature_schema?.length ?? 0}. Hash {row.sha256?.slice(0, 12)}.</p>
            <p className="mt-1 text-xs text-[#64748B]">Promotion stays on the server for administrators. This card is read-only.</p>
            {row.feature_schema && row.feature_schema.length > 0 && (
              <div className="mt-3">
                <CollapsibleSection title="Inspect Feature Schema" badge={`${row.feature_schema.length} features`} defaultOpen={false}>
                  <div className="flex flex-wrap gap-1.5">
                    {row.feature_schema.map((feat) => (
                      <span key={feat} className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs dark:border-[#263548] dark:bg-[#111C2E]">
                        {feat}
                      </span>
                    ))}
                  </div>
                </CollapsibleSection>
              </div>
            )}
          </article>
        ))}
      </div>
    </Panel>
  );
}

export function Research() {
  const { data, error, loading } = useLoad<Record<string, { champion?: string; positive_rate?: number; rows?: number; comparison?: Record<string, { val_pr_auc?: number }>; test_reports?: Record<string, { pr_auc?: number; f2?: number; confusion?: { tn: number; fp: number; fn: number; tp: number } }>; test?: { mae?: number; interval_coverage_90_nominal?: number } }>>("/api/v1/metrics");
  const fraud = data?.["fraud_metrics.json"];
  const income = data?.["income_metrics.json"];
  const prBars = Object.entries(fraud?.comparison || {}).map(([name, value]) => ({ name, prAuc: value.val_pr_auc || 0 }));
  const f2Bars = Object.entries(fraud?.test_reports || {}).map(([name, value]) => ({ name, f2: value.f2 || 0 }));
  const matrix = fraud?.test_reports?.supervised_ml?.confusion;
  return (
    <Panel title="Research metrics" subtitle="Offline validation PR-AUC, Test F2 scores, and supervised confusion matrix">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading saved evaluation files…</p>}
      <p className="text-sm text-[#475569] dark:text-[#94A3B8]">These charts use the stored evaluation file. They are synthetic. A full precision-recall curve was not saved, so this page does not draw one.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        <Stat label="Champion" value={String(fraud?.champion || "loading")} />
        <Stat label="Dataset Rows" value={String(fraud?.rows ?? "loading")} />
        <Stat label="Positive Rate" value={fraud?.positive_rate ? `${(fraud.positive_rate * 100).toFixed(2)}%` : "loading"} />
        <Stat label="Income Test MAE" value={String(income?.test?.mae ?? "loading")} />
      </div>
      <p className="sr-only">Champion {fraud?.champion || "loading"}. Rows {fraud?.rows ?? "loading"}. Positive rate {fraud?.positive_rate ? `${(fraud.positive_rate * 100).toFixed(2)}%` : "loading"}. Income test MAE {income?.test?.mae ?? "loading"}.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="h-56 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]"><ResponsiveContainer width="100%" height="100%"><BarChart data={prBars}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="prAuc" fill="#12304A" name="Validation PR-AUC" /></BarChart></ResponsiveContainer></div>
        <div className="h-56 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]"><ResponsiveContainer width="100%" height="100%"><BarChart data={f2Bars}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="f2" fill="#087F8C" name="Test F2" /></BarChart></ResponsiveContainer></div>
      </div>
      {matrix && (
        <div className="mt-4 rounded-xl border border-[#E2E8F0] p-4 dark:border-[#263548]">
          <h2 className="mb-2 text-sm font-semibold">Supervised Confusion Matrix</h2>
          <div className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
            <div className="rounded-lg bg-emerald-50 p-2.5 dark:bg-emerald-950/40"><p className="text-xs text-[#475569]">True Negative</p><p className="text-lg font-bold">{matrix.tn}</p></div>
            <div className="rounded-lg bg-amber-50 p-2.5 dark:bg-amber-950/40"><p className="text-xs text-[#475569]">False Positive</p><p className="text-lg font-bold">{matrix.fp}</p></div>
            <div className="rounded-lg bg-red-50 p-2.5 dark:bg-red-950/40"><p className="text-xs text-[#475569]">False Negative</p><p className="text-lg font-bold">{matrix.fn}</p></div>
            <div className="rounded-lg bg-teal-50 p-2.5 dark:bg-teal-950/40"><p className="text-xs text-[#475569]">True Positive</p><p className="text-lg font-bold">{matrix.tp}</p></div>
          </div>
          <p className="mt-2 text-xs text-[#475569]">Supervised confusion matrix: true negative {matrix.tn}, false positive {matrix.fp}, false negative {matrix.fn}, true positive {matrix.tp}.</p>
        </div>
      )}
    </Panel>
  );
}

export function Watch() {
  const { token } = useAuth();
  const list = useLoad<{ items: Array<{ id: string; name: string; list_name: string }>; note: string }>(token ? "/api/v1/watchlist" : null);
  const [nameInput, setNameInput] = useState("");
  const [result, setResult] = useState<{ matches: Array<{ watchlist_name: string; score: number; requires_human_review: boolean }>; note: string } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  async function screenName(name: string) {
    const next = await api<{ matches: Array<{ watchlist_name: string; score: number; requires_human_review: boolean }>; note: string }>("/api/v1/watchlist/screen", { method: "POST", body: JSON.stringify({ name }) }, token);
    setResult(next);
    setHistory((current) => [`${name}: ${next.matches.length} possible match(es)`, ...current].slice(0, 6));
  }
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    await screenName(name);
  }
  return (
    <Panel title="Synthetic watchlist" subtitle="Fuzzy string similarity screening against synthetic demonstration entries">
      {list.error && <ErrorText error={list.error} />}
      <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{list.data?.note}</p>
      <div className="my-3 grid gap-2 sm:grid-cols-2">
        {(list.data?.items || []).map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => { setNameInput(row.name); screenName(row.name); }}
            className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 text-left text-sm transition hover:border-[#087F8C] dark:border-[#263548]"
          >
            <span><strong>{row.name}</strong> · {row.list_name}</span>
            <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-800">human review required</span>
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="flex gap-2">
        <input name="name" aria-label="Name to screen" value={nameInput} onChange={(e) => setNameInput(e.target.value)} className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" placeholder="Samira Q. Demo" />
        <button className="rounded-lg bg-[#12304A] px-4 py-1.5 text-sm font-medium text-white" type="submit">Screen</button>
      </form>
      {result && <p className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm dark:border-[#263548] dark:bg-[#111C2E]">{result.matches.length ? result.matches.map((match) => `${match.watchlist_name} similarity ${(match.score * 100).toFixed(0)}%, review required`).join("; ") : "No match at the configured threshold."} {result.note}</p>}
      {history.length > 0 && <ul className="mt-2 space-y-1 text-xs text-[#475569]">{history.map((item) => <li key={item}>{item}</li>)}</ul>}
    </Panel>
  );
}

export function Aml({ userId }: { userId?: string }) {
  const { token, role } = useAuth();
  const staff = role === "analyst" || role === "admin";
  const me = useLoad<{ id: string }>(token && !staff ? "/api/v1/auth/me" : null);
  const catalog = useLoad<{ items: Array<{ user_id: string; legal_name: string }> }>(token && staff ? "/api/v1/kyc" : null);
  const [picked, setPicked] = useState("");
  const id = userId || picked || (staff ? catalog.data?.items?.[0]?.user_id : me.data?.id);
  const profile = useLoad<Record<string, unknown>>(id ? `/api/v1/kyc/${id}` : null);
  const completeness = profile.error ? "Unavailable" : typeof profile.data?.completeness === "number" ? `${Math.round(Number(profile.data.completeness) * 100)}%` : "Loading";
  return (
    <Panel title="AML-inspired monitoring" subtitle="Synthetic KYC completeness check without storing sensitive passport or visa documents">
      {(me.loading || catalog.loading || profile.loading) && <p>Loading the synthetic profile…</p>}
      {profile.error && <ErrorText error={profile.error} />}
      {staff && (
        <label className="mb-3 block text-sm font-medium">Synthetic profile
          <select className="mt-1 block rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" value={picked} onChange={(event) => setPicked(event.target.value)}>
            {(catalog.data?.items || []).map((row) => <option key={row.user_id} value={row.user_id}>{row.legal_name}</option>)}
          </select>
        </label>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="Profile completeness" value={completeness} hint="Share of name, year, city, country, and review status" />
        <Stat label="Review status" value={String(profile.data?.review_status || "Loading")} hint="Synthetic status only" />
        <Stat label="City" value={String(profile.data?.city || "Loading")} hint="No passport or immigration document is stored" />
      </div>
      <p className="mt-3 text-sm text-[#475569] dark:text-[#94A3B8]">{String(profile.data?.note || "This module is educational. It is not certified AML software.")}</p>
    </Panel>
  );
}

export function Admin() {
  const { data, error } = useLoad<{ items: Array<Record<string, string | boolean>> }>("/api/v1/admin/users");
  const status = useLoad<Record<string, string | number | boolean>>("/api/v1/admin/status");
  const [roleFilter, setRoleFilter] = useState("all");
  const users = (data?.items || []).filter((u) => roleFilter === "all" || u.role === roleFilter);
  return (
    <Panel title="Administration" subtitle="Manage seeded personas, system status, and audit chain health">
      {error && <ErrorText error={error} />}
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Stat label="Audit Chain Integrity" value={status.data ? (status.data.audit_ok ? "Verified OK" : "Mismatch") : "Loading"} hint={`Audit chain ok: ${String(status.data?.audit_ok)}`} />
        <Stat label="Logged Audit Events" value={String(status.data?.events ?? "Loading")} hint={`Events ${String(status.data?.events)}`} />
      </div>
      <div className="mb-3 flex gap-1.5">
        {["all", "worker", "analyst", "admin"].map((r) => (
          <button key={r} type="button" onClick={() => setRoleFilter(r)} className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${roleFilter === r ? "bg-[#12304A] text-white" : "border border-[#E2E8F0]"}`}>{r}</button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
        {users.map((row) => (
          <div key={String(row.id)} className="rounded-xl border border-[#E2E8F0] p-3 text-sm dark:border-[#263548]">
            <p className="font-semibold text-[#12304A] dark:text-white">{String(row.full_name)}</p>
            <p className="mt-1 text-xs text-[#475569]"><span className="uppercase">{String(row.role)}</span> · {row.is_active ? "active" : "inactive"}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function Audit() {
  const verify = useLoad<Record<string, string | number | boolean | null>>("/api/v1/audit/verify");
  const events = useLoad<{ items: Array<{ seq: number; action: string; event_hash: string }> }>("/api/v1/audit?limit=8");
  return (
    <Panel title="Audit chain" subtitle="Tamper-evident SHA-256 hash chain across administrative and analyst actions">
      {(verify.error || events.error) && <ErrorText error={verify.error || events.error} />}
      {verify.loading && <p>Checking the hash chain…</p>}
      <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
        Hash chain {verify.data?.ok ? "matches" : verify.data ? "does not match" : "still loading"} across {String(verify.data?.checked ?? "…")} events. This detects a changed row. It is not immutable storage.
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {(events.data?.items || []).map((row) => (
          <li key={row.seq} className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 dark:border-[#263548]">
            <span><strong>#{row.seq}</strong> {row.action}</span>
            <code className="rounded bg-[#F8FAFC] px-2 py-0.5 text-xs text-[#087F8C] dark:bg-[#111C2E]">{row.event_hash.slice(0, 12)}</code>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function SecurityPage() {
  return (
    <Panel title="Security controls" subtitle="Authentication, token separation, and server-side RBAC policies">
      <ul className="list-disc space-y-2 pl-5 text-sm">
        <li>Passwords are hashed with bcrypt.</li>
        <li>Access tokens expire. Refresh tokens are a separate type.</li>
        <li>Roles are checked on the server.</li>
        <li>Account numbers are stored masked.</li>
        <li>The local JWT secret in `.env.example` is a demo default and must be replaced before any shared deployment.</li>
      </ul>
    </Panel>
  );
}

const DOC_LINKS = [
  ["implementation", "Getting started"],
  ["architecture", "Architecture"],
  ["ml", "Machine learning"],
  ["risk", "RiskShield"],
  ["aml", "AML-inspired monitoring"],
  ["api", "API reference"],
  ["security", "Security"],
  ["evaluation", "Model evaluation"],
  ["detectra", "Detectra alignment"],
  ["verification", "Known limitations"],
];

export function Doc({ slug, title }: { slug: string; title: string }) {
  const { data, error, loading } = useLoad<{ markdown: string }>(`/api/v1/docs/${slug}`);
  const [searchQuery, setSearchQuery] = useState("");
  const lines = useMemo(() => (data?.markdown || "").split("\n"), [data?.markdown]);
  const headings = useMemo(() => lines.filter((l) => l.startsWith("# ") || l.startsWith("## ")).map((l) => l.replace(/^#+\s*/, "")), [lines]);
  const filteredLines = useMemo(() => {
    if (!searchQuery.trim()) return lines;
    const q = searchQuery.toLowerCase();
    return lines.filter((line) => line.startsWith("#") || line.toLowerCase().includes(q));
  }, [lines, searchQuery]);

  return (
    <Panel title={title} subtitle="Interactive documentation explorer with instant section filtering">
      <nav aria-label="Documentation sections" className="mb-4 flex flex-wrap gap-1.5">
        {DOC_LINKS.map(([id, label]) => (
          <a
            key={id}
            className={`rounded-lg border px-2.5 py-1 text-sm font-medium transition ${slug === id ? "border-[#12304A] bg-[#12304A] text-white dark:border-[#087F8C] dark:bg-[#087F8C]" : "border-[#E2E8F0] text-[#087F8C] hover:bg-[#F8FAFC] dark:border-[#263548]"}`}
            href={id === "implementation" ? "/docs" : `/docs/${id}`}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <input
          aria-label="Filter document lines"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search keywords inside this document…"
          className="w-full max-w-sm rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]"
        />
        {headings.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-xs text-[#475569]">
            <span className="font-semibold">Sections:</span>
            {headings.slice(0, 5).map((h) => <span key={h} className="rounded bg-[#F8FAFC] px-2 py-0.5 dark:bg-[#111C2E]">{h}</span>)}
          </div>
        )}
      </div>
      {loading && <p>Loading this document…</p>}
      {error && <ErrorText error={error} />}
      {!loading && !error && !data?.markdown && <p>This document has no stored text.</p>}
      <article className="max-w-3xl space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm leading-6 dark:border-[#263548] dark:bg-[#111C2E]">
        {filteredLines.map((line, index) => {
          if (line.startsWith("# ")) return <h2 key={index} className="border-b border-[#E2E8F0] pb-1 pt-2 text-xl font-semibold text-[#12304A] dark:border-[#263548] dark:text-white">{line.slice(2)}</h2>;
          if (line.startsWith("## ")) return <h3 key={index} className="pt-2 text-lg font-semibold text-[#087F8C]">{line.slice(3)}</h3>;
          if (!line.trim()) return null;
          return <p key={index}>{line}</p>;
        })}
      </article>
      <p className="mt-4 text-xs text-[#475569]">GigPulse is an independent educational project. It is not integrated with or certified by LEADS Corporation. Detectra is referenced only from the public page at leads.com.bd.</p>
    </Panel>
  );
}

export function Presentation() {
  const { token, demo } = useAuth();
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState("");
  async function run() {
    setError("");
    setLog([]);
    try {
      if (!token) await demo("worker");
      const session = JSON.parse(sessionStorage.getItem("gigpulse-session") || "{}") as { access_token: string };
      const bearer = session.access_token;
      const statement = await api<Record<string, string>>("/api/v1/earnings/statement", {}, bearer);
      const forecast = await api<Record<string, number>>("/api/v1/income/predict", { method: "POST", body: JSON.stringify({ platform: "uber", hour: 18, dow: 5, hours: 3 }) }, bearer);
      const me = await api<{ id: string }>("/api/v1/auth/me", {}, bearer);
      const scored = await api<Record<string, unknown>>("/api/v1/transactions", { method: "POST", body: JSON.stringify({ idempotency_key: `demo-${Date.now()}`, source: "presentation", event_type: "bank_transfer", channel: "bank_transfer", amount_cents: 18000, currency: "USD", occurred_at: new Date().toISOString(), status: "posted", device_id: "dev-unknown", beneficiary_id: "ben-new", geo_bucket: 2, account_reference: "demo-account-0099", user_id: me.id }) }, bearer);
      setLog([
        `True net income $${statement.true_net}. Hourly $${statement.true_net_hourly ?? "n/a"}.`,
        `Forecast hourly net ${forecast.hourly_net.toFixed(2)} (${forecast.low.toFixed(2)} to ${forecast.high.toFixed(2)}).`,
        `Risk score ${scored.risk_score} (${scored.band}). ML probability ${scored.ml_probability}. Anomaly ${scored.anomaly_score}. Rules ${(scored.triggered_rules as unknown[])?.length ?? 0}.`,
      ]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Demo failed");
    }
  }
  return <Panel title="From Gig Earnings to Financial Crime Intelligence"><button type="button" className="rounded-lg bg-pine px-4 py-2 font-medium text-white" onClick={run}>Run the synthetic walkthrough</button>{error && <ErrorText error={error} />}<ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">{log.map((item) => <li key={item} className="rounded-lg border border-[#E2E8F0] p-2.5">{item}</li>)}</ol></Panel>;
}

export function Pitch() {
  return <Panel title="Pitch"><ol className="list-decimal space-y-2 pl-5 text-sm"><li>Gig workers see gross pay, not true net.</li><li>GigPulse separates fees, operating cost, tax reserve, and unique hours.</li><li>A trained model forecasts hourly net and is compared with a median baseline.</li><li>OR-Tools builds a week that keeps a rest day.</li><li>RiskShield scores synthetic events with rules, a forest, and an isolation forest.</li><li>An analyst records a decision. The audit hash chain records it.</li><li>Nothing here is a bank integration, a sanction screen, or a tax filing.</li></ol></Panel>;
}

export function Mileage() {
  const { token } = useAuth();
  const { data, error, reload } = useLoad<{ items: Array<Record<string, string | number>> }>(token ? "/api/v1/mileage" : null);
  const [note, setNote] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/mileage", { method: "POST", body: JSON.stringify({ occurred_on: form.get("date"), miles: Number(form.get("miles")), purpose: form.get("purpose") }) }, token);
    setNote("Mileage saved.");
    await reload();
  }
  const totalMiles = (data?.items || []).reduce((sum, r) => sum + Number(r.miles || 0), 0);
  return (
    <Panel title="Mileage" subtitle={`Total recorded mileage: ${totalMiles.toFixed(1)} miles`}>
      {error && <ErrorText error={error} />}
      <form onSubmit={onSubmit} className="mb-4 flex flex-wrap gap-2">
        <input name="date" type="date" required className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
        <input name="miles" type="number" min="0" step="0.1" required placeholder="Miles" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
        <input name="purpose" placeholder="Purpose" className="rounded-lg border px-2.5 py-1.5 text-sm dark:border-[#263548] dark:bg-[#111C2E]" />
        <button className="rounded-lg bg-navy px-4 py-1.5 text-sm font-medium text-white" type="submit">Add</button>
      </form>
      {note && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{note}</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {(data?.items || []).map((row) => (
          <li key={String(row.id)} className="rounded-xl border border-[#E2E8F0] p-3 text-sm dark:border-[#263548]">
            <strong>{row.occurred_on}</strong>: {row.miles} miles · {row.purpose}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function Savings() {
  const { data, error } = useLoad<Record<string, unknown>>(useAuth().token ? "/api/v1/dashboard/worker" : null);
  const prefs = useLoad<Record<string, number>>(useAuth().token ? "/api/v1/preferences" : null);
  const reserve = Number(data?.reserve || 0);
  const goal = Number(prefs.data?.savings_goal_cents || 50000) / 100;
  const progress = goal > 0 ? Math.min(100, (reserve / goal) * 100) : 0;
  return (
    <Panel title="Savings" subtitle="Emergency reserve progress computed from true net income">
      {error && <ErrorText error={error} />}
      <p className="text-lg font-semibold text-[#12304A] dark:text-white">Reserve ${reserve.toFixed(2)} of a ${goal.toFixed(2)} goal ({progress.toFixed(0)}%).</p>
      <div className="mt-3 h-4 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-label="Savings progress">
        <div className="h-full bg-pine transition-all" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-3 text-sm text-[#475569] dark:text-[#94A3B8]">Progress uses true-net reserve floored at zero. It is not a bank balance.</p>
    </Panel>
  );
}

export function Cashflow() {
  const { data, error } = useLoad<Record<string, unknown>>(useAuth().token ? "/api/v1/cashflow" : null);
  const categories = (data?.expense_categories || []) as Array<{ category: string; amount_cents: number }>;
  return (
    <Panel title="Cash flow" subtitle="Net cash flow summary and expense category distribution">
      {error && <ErrorText error={error} />}
      <p className="text-base font-medium">True net ${String(data?.true_net ?? "—")}. Tax reserve ${String(data?.tax_reserve ?? "—")}.</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {categories.map((row) => (
          <li key={row.category} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 text-sm dark:border-[#263548]">
            <span className="capitalize">{row.category}</span>
            <strong>{dollarsFromCents(row.amount_cents)}</strong>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-[#475569] dark:text-[#94A3B8]">{String(data?.note || "")}</p>
    </Panel>
  );
}

export function RiskHome() {
  const { role, token } = useAuth();
  const overview = useLoad<Record<string, unknown>>(token && (role === "analyst" || role === "admin") ? "/api/v1/risk/overview" : null);
  const alerts = useLoad<{ items: Array<{ severity: string }> }>(token && (role === "analyst" || role === "admin") ? "/api/v1/alerts" : null);
  const [replay, setReplay] = useState<Record<string, unknown> | null>(null);
  const [replayingId, setReplayingId] = useState("");
  const scenarios = [
    ["normal_payout", "Normal payout", "A routine gig payout on the known device."],
    ["duplicate_payout", "Duplicate payout", "The same payout posted twice within a minute."],
    ["burst", "Rapid transfer sequence", "Five transfers from a new device and beneficiary."],
    ["legitimate_repeat", "Legitimate repeated transfer", "Two small expenses close together."],
  ] as const;
  async function run(scenario: string) {
    setReplayingId(scenario);
    try {
      const result = await api<{ events: Array<Record<string, unknown>> }>("/api/v1/demo/replay", { method: "POST", body: JSON.stringify({ scenario }) }, token);
      setReplay(result.events[result.events.length - 1]);
      await overview.reload();
    } finally {
      setReplayingId("");
    }
  }
  const severityBars = ["low", "medium", "high", "critical"].map((name) => ({ name, count: (alerts.data?.items || []).filter((row) => row.severity === name).length }));
  if (role !== "analyst" && role !== "admin") return <Transactions />;
  const top = (overview.data?.top_rules || []) as Array<{ name: string; count: number }>;
  return (
    <div className="space-y-4">
      <Panel title="RiskShield" subtitle="Real-time financial crime & payout anomaly command center">
        {overview.error && <ErrorText error={overview.error} />}
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Monitored transactions" value={overview.loading ? "Loading" : String(overview.data?.transactions ?? 0)} />
          <Stat label="High-risk events" value={overview.loading ? "Loading" : String(overview.data?.high_risk ?? 0)} />
          <Stat label="Open alerts" value={overview.loading ? "Loading" : String(overview.data?.open_alerts ?? 0)} />
          <Stat label="Active investigations" value={overview.loading ? "Loading" : String(overview.data?.open_cases ?? 0)} />
          <Stat label="Resolved cases" value={overview.loading ? "Loading" : String(overview.data?.resolved_cases ?? 0)} />
          <Stat label="Model latency p95" value={overview.data?.recent_model_latency_p95_ms == null ? "No sample yet" : `${Number(overview.data.recent_model_latency_p95_ms).toFixed(2)} ms`} hint="From recent prediction logs, not a new benchmark" />
        </div>
        <p className="mt-3 text-sm text-[#475569] dark:text-[#94A3B8]">Model {String(overview.data?.model_version || "loading")}. Active rules {String(overview.data?.active_rules ?? "loading")}. Health {overview.error ? "degraded" : "ready"}.</p>

        <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#263548] dark:bg-[#111C2E]">
          <h2 className="mb-1 text-sm font-semibold text-[#12304A] dark:text-white">Interactive Synthetic Scenario Replay</h2>
          <p className="mb-3 text-xs text-[#475569] dark:text-[#94A3B8]">Click any scenario below to simulate a transaction stream and score it live through the rules + ML pipeline.</p>
          <div className="grid gap-2 md:grid-cols-2">
            {scenarios.map(([id, title, body]) => (
              <button
                key={id}
                type="button"
                disabled={Boolean(replayingId)}
                className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-left transition hover:border-[#087F8C] hover:shadow-sm dark:border-[#263548] dark:bg-[#162235]"
                onClick={() => run(id)}
              >
                <span className="font-semibold text-[#12304A] dark:text-white">{title}</span>
                <span className="mt-1 block text-xs text-[#475569] dark:text-[#94A3B8]">{body}</span>
              </button>
            ))}
          </div>
          {replay && (
            <div className="mt-3 rounded-lg border border-[#087F8C] bg-[#F0FDFA] p-3 text-sm dark:bg-[#112233]">
              <p>Synthetic event {String(replay.event_id)}. Fraud probability {String(replay.ml_probability)}. Anomaly {String(replay.anomaly_score)}. Review score {String(replay.risk_score)}. Rules {((replay.triggered_rules || []) as Array<{ name: string }>).map((rule) => rule.name).join(", ") || "none"}. Alert {String(replay.alert_id || "none")}.</p>
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]">
            <h2 className="mb-2 text-base font-semibold">Frequently triggered rules</h2>
            {top.length === 0 ? <p className="text-sm">No rule triggers in the current records.</p> : (
              <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={top.map((row) => ({ name: row.name, count: row.count }))}><XAxis dataKey="name" interval={0} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#087F8C" name="Triggers" /></BarChart></ResponsiveContainer></div>
            )}
          </div>
          <div className="rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]">
            <h2 className="mb-2 text-base font-semibold">Alert severity</h2>
            <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={severityBars}><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Bar dataKey="count" fill="#12304A" name="Alerts" /></BarChart></ResponsiveContainer></div>
          </div>
        </div>
      </Panel>
      <Transactions />
    </div>
  );
}

export function DemoGate({ persona, children }: { persona: string; children: React.ReactNode }) {
  const auth = useAuth();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancel = false;
    setReady(false);
    auth.demo(persona).then(() => { if (!cancel) setReady(true); }).catch((reason: Error) => { if (!cancel) setError(reason.message); });
    return () => { cancel = true; };
  }, [persona]);
  if (error) return <ErrorText error={error} />;
  if (!ready) return <p>Opening the synthetic {persona} demo…</p>;
  return <>{children}</>;
}
