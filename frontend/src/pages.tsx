import { useEffect, useState, type FormEvent } from "react";
import { Bar, BarChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "./auth";
import { api } from "./lib/api";
import { centsToChartDollars, dollarsFromCents } from "./lib/format";
import { useI18n } from "./lib/i18n";
import { ErrorText, Panel, RiskBadge } from "./ui";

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
  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F172A]">
      <header className="flex items-center justify-between px-6 py-4">
        <p className="text-lg font-semibold text-[#12304A]">GigPulse</p>
        <a className="text-sm text-[#087F8C]" href="/docs">Documentation</a>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-16">
        <section className="mt-6 grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-sm text-[#475569]">Research prototype · synthetic data · not a LEADS product</p>
            <h1 className="mt-3 text-4xl font-semibold text-[#12304A]">Work smarter. Earn better. Stay financially secure.</h1>
            <p className="mt-3 text-lg text-[#475569]">AI-powered income intelligence and financial risk management for immigrant gig workers.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a className="rounded bg-[#12304A] px-4 py-2 text-white" href="/demo-user">Worker demo</a>
              <a className="rounded bg-[#087F8C] px-4 py-2 text-white" href="/demo-analyst">RiskShield demo</a>
            </div>
          </div>
          <aside className="rounded-xl border border-[#E2E8F0] bg-white p-4" aria-label="Synthetic dashboard preview">
            <p className="text-xs uppercase tracking-wide text-[#475569]">Synthetic demonstration</p>
            <p className="mt-1 text-sm text-[#475569]">Seeded worker statement. These are not live market statistics.</p>
            <div className="kpi-grid mt-4">
              <article className="kpi-card rounded-xl border border-[#E2E8F0] p-4"><p className="text-sm text-[#475569]">Gross income</p><p className="text-2xl font-semibold text-[#12304A]">$4,201.00</p></article>
              <article className="kpi-card rounded-xl border border-[#E2E8F0] p-4"><p className="text-sm text-[#475569]">True net</p><p className="text-2xl font-semibold text-[#12304A]">$2,148.93</p></article>
              <article className="kpi-card rounded-xl border border-[#E2E8F0] p-4"><p className="text-sm text-[#475569]">Net hourly</p><p className="text-2xl font-semibold text-[#12304A]">$12.64</p></article>
              <article className="kpi-card rounded-xl border border-[#E2E8F0] p-4"><p className="text-sm text-[#475569]">Expenses</p><p className="text-2xl font-semibold text-[#12304A]">$718.00</p></article>
            </div>
          </aside>
        </section>
        <section className="mt-10 grid gap-4 md:grid-cols-4">
          {[
            ["Income intelligence", "True net pay after fees, costs, and a tax reserve."],
            ["Shift optimization", "A rested week from the OR-Tools planner."],
            ["Financial risk protection", "Rules, a random forest, and an isolation forest."],
            ["Cross-border planning", "Simulated remittance quotes. No money is sent."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-xl border border-[#E2E8F0] bg-white p-4"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-[#475569]">{body}</p></article>
          ))}
        </section>
        <section className="mt-10">
          <h2 className="text-xl font-semibold">How it works</h2>
          <ol className="mt-3 grid gap-3 md:grid-cols-4">
            {["Record earnings", "Calculate true net", "Plan a rested week", "Review synthetic risk"].map((step, index) => (
              <li key={step} className="rounded-xl border border-[#E2E8F0] bg-white p-4"><span className="text-sm text-[#087F8C]">{index + 1}</span><p className="font-semibold">{step}</p></li>
            ))}
          </ol>
        </section>
        <section className="mt-8 grid gap-3 md:grid-cols-3">
          <a className="rounded-xl border bg-white p-4" href="/demo-user"><h2 className="font-semibold">Worker demo</h2><p className="text-sm text-[#475569]">Amina Rahman’s seeded earnings.</p></a>
          <a className="rounded-xl border bg-white p-4" href="/demo-analyst"><h2 className="font-semibold">Risk analyst demo</h2><p className="text-sm text-[#475569]">Score a synthetic transfer and open a case.</p></a>
          <a className="rounded-xl border bg-white p-4" href="/demo-admin"><h2 className="font-semibold">Administrator demo</h2><p className="text-sm text-[#475569]">Users, rules, and the audit chain.</p></a>
        </section>
      </main>
      <footer className="border-t px-6 py-4 text-sm text-[#475569]">Independent educational prototype. No bank integration and no LEADS endorsement.</footer>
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
    <form onSubmit={onSubmit} className="mb-4 grid gap-2 rounded border border-line p-3">
      <label>Email<input name="email" type="email" required className="mt-1 w-full rounded border px-2 py-1" defaultValue="amina.rahman@demo.gigpulse.test" /></label>
      <label>Password<input name="password" type="password" required className="mt-1 w-full rounded border px-2 py-1" defaultValue="WorkerDemo#2026" /></label>
      <button className="rounded bg-ink px-3 py-2 text-paper" type="submit">Sign in</button>
      {error && <ErrorText error={error} />}
    </form>
  );
}

export function Dashboard() {
  const { t } = useI18n();
  const { token } = useAuth();
  const { data, error, reload } = useLoad<Record<string, unknown>>(token ? "/api/v1/dashboard/worker" : null);
  const trends = useLoad<{ points: Array<{ day: string; gross_cents: number; net_cents: number }> }>(token ? "/api/v1/earnings/trends?days=30" : null);
  const statement = (data?.statement || {}) as Record<string, unknown>;
  const platforms = (data?.platforms || []) as Array<{ platform: string; net: string }>;
  const safety = (data?.safety || {}) as { status?: string; guidance?: Record<string, { model?: string; disclaimer?: string }> };
  const { language } = useI18n();
  const guidance = safety.guidance?.[language] || safety.guidance?.en;
  return (
    <div className="space-y-4">
      <LoginPanel />
      <Panel title="Worker dashboard">
        {error && <><ErrorText error={error} /><button type="button" className="mt-2 rounded border px-3 py-1 text-sm" onClick={() => reload().catch(() => undefined)}>Retry</button></>}
        {!token && <p>Sign in or open the worker demo to load your records.</p>}
        {token && !data && !error && <p>Loading your financial records…</p>}
        <div className="kpi-grid">
          <Stat label={t.income} value={data ? usd(data.total_income) : "Loading"} hint="All recorded gross pay, tips, and bonuses" />
          <Stat label={t.net} value={data ? usd(data.true_net_income) : "Loading"} hint="Gross minus fees, operating costs, and the tax reserve" />
          <Stat label={t.hourly} value={data ? (data.net_hourly ? `$${data.net_hourly}` : "No online hours") : "Loading"} hint="True net divided by unique online hours" />
          <Stat label={t.expenses} value={data ? usd(data.expenses) : "Loading"} hint="Fuel, maintenance, depreciation, tolls, and instant fees" />
          <div className="rounded border border-line p-3"><p className="text-sm">{t.safety}</p><RiskBadge band={safety.status} /></div>
        </div>
        {guidance && <p className="mt-3 text-sm">{guidance.model} {guidance.disclaimer}</p>}
        <p className="mt-2 text-sm text-stone-600">Duplicates excluded: {String(statement.duplicate_count ?? 0)}. Overlap minutes counted once: {String(statement.overlap_minutes ?? 0)}.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="h-64 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]" role="img" aria-label="Gross and net income in US dollars by day">
            <h2 className="mb-2 text-base font-semibold">Income trend (USD per day)</h2>
            {(trends.data?.points || []).length === 0 ? <p className="text-sm">No paid days in this range.</p> : (
            <ResponsiveContainer width="100%" height="85%">
              <LineChart data={(trends.data?.points || []).map((point) => ({ day: point.day.slice(5), gross: centsToChartDollars(point.gross_cents), net: centsToChartDollars(point.net_cents) }))}>
                <XAxis dataKey="day" />
                <YAxis tickFormatter={(value) => `$${value}`} />
                <Tooltip formatter={(value) => dollarsFromCents(Math.round(Number(value) * 100))} />
                <Legend />
                <Line dataKey="gross" name="Gross USD" stroke="#087F8C" dot={false} />
                <Line dataKey="net" name="Net before tax USD" stroke="#15803D" dot={false} />
              </LineChart>
            </ResponsiveContainer>
            )}
          </div>
          <div className="h-64 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]" role="img" aria-label="Net income in US dollars by platform">
            <h2 className="mb-2 text-base font-semibold">Earnings by platform (USD)</h2>
            <ResponsiveContainer width="100%" height="85%">
              <BarChart data={(platforms as Array<{ platform: string; net_cents?: number }>).map((row) => ({ platform: row.platform, net: centsToChartDollars(row.net_cents || 0) }))}>
                <XAxis dataKey="platform" />
                <YAxis tickFormatter={(value) => `$${value}`} />
                <Tooltip formatter={(value) => dollarsFromCents(Math.round(Number(value) * 100))} />
                <Legend />
                <Bar dataKey="net" fill="#12304A" name="Net before tax USD" />
              </BarChart>
            </ResponsiveContainer>
          </div>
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

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="kpi-card rounded-xl border border-[#E2E8F0] bg-white p-5 dark:border-[#263548] dark:bg-[#111C2E]"><p className="text-sm text-[#475569] dark:text-[#94A3B8]">{label}</p>{value === "Loading" ? <div className="skeleton mt-2" aria-busy="true" aria-label={`Loading ${label}`} /> : <p className="mt-1 text-[28px] font-semibold leading-tight text-[#12304A] dark:text-white">{value}</p>}{hint && <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8]">{hint}</p>}</div>;
}

export function Earnings() {
  const { token } = useAuth();
  const { data, error, loading, reload } = useLoad<{ items: Array<Record<string, string | number>>; total: number }>(token ? "/api/v1/earnings?limit=100" : null);
  const statement = useLoad<Record<string, string>>(token ? "/api/v1/earnings/statement" : null);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [message, setMessage] = useState("");
  const rows = (data?.items || []).filter((row) => (platform === "all" || row.platform === platform) && String(row.platform).includes(query.toLowerCase()));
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
    <Panel title="Earnings ledger">
      {error && <ErrorText error={error} />}
      <p className="text-sm text-[#475569] dark:text-[#94A3B8]">{statement.loading || !statement.data ? "Loading the statement…" : `Gross $${statement.data.gross}. Operating costs $${statement.data.operating_expenses}. Estimated take-home $${statement.data.true_net}.`}</p>
      <div className="my-3 flex flex-wrap gap-2">
        <input aria-label="Search platform" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter platform" className="rounded border px-2 py-1" />
        <select aria-label="Platform" value={platform} onChange={(event) => setPlatform(event.target.value)} className="rounded border px-2 py-1"><option value="all">All platforms</option>{["uber", "lyft", "doordash", "instacart", "amazon_flex"].map((name) => <option key={name}>{name}</option>)}</select>
      </div>
      <form onSubmit={onSubmit} className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="Earnings CSV" type="file" name="file" accept=".csv" required />
        <button className="rounded bg-[#12304A] px-3 py-1 text-white" type="submit">Import CSV</button>
      </form>
      <form onSubmit={addManual} className="mb-3 grid gap-2 md:grid-cols-5">
        <select name="platform" aria-label="New platform">{["uber", "lyft", "doordash", "instacart", "amazon_flex"].map((name) => <option key={name}>{name}</option>)}</select>
        <input name="started" type="datetime-local" required aria-label="Start" />
        <input name="ended" type="datetime-local" required aria-label="End" />
        <input name="gross" type="number" min="0" step="0.01" placeholder="Gross USD" required aria-label="Gross dollars" />
        <button className="rounded border px-3 py-1" type="submit">Add row</button>
      </form>
      {message && <p className="mb-2 text-sm">{message}</p>}
      {loading && <p>Loading earnings…</p>}
      {!loading && rows.length === 0 && <p>No earnings match this filter. Import a CSV or add a row.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-[#64748B]"><th>Platform</th><th>Start</th><th>Gross</th><th>Status</th><th>Reference</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)} className="border-t border-[#E2E8F0] dark:border-[#263548]"><td className="py-2">{row.platform}</td><td>{String(row.started_at).slice(0, 16)}</td><td>${(Number(row.gross_cents) / 100).toFixed(2)}</td><td>{row.payout_status}</td><td>{row.payout_reference}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function Shifts() {
  const { token } = useAuth();
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  async function run() {
    setError("");
    try {
      setResult(await api("/api/v1/schedule/optimize", { method: "POST", body: JSON.stringify({ daily_hours: 8, weekly_hours: 36 }) }, token));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Optimizer failed");
    }
  }
  const chosen = (result?.chosen || []) as Array<Record<string, string | number>>;
  return (
    <Panel title="Shift optimizer">
      <button className="rounded bg-sea px-3 py-2 text-white" type="button" onClick={run}>Build a rested week</button>
      {error && <ErrorText error={error} />}
      {result && (
        <div className="mt-3 space-y-2 text-sm">
          <p>Solver status: {String(result.status)}. Objective {String(result.objective)}. Baseline {String(result.baseline)}. Improvement {String(result.improvement)}.</p>
          <ul>{((result.constraints || []) as string[]).map((item) => <li key={item}>{item}</li>)}</ul>
          <p>{String(result.safety_note)}</p>
          <ul>{chosen.map((item, index) => <li key={index}>Day {item.day} hour {item.hour}: {item.platform}, expected slot {item.expected_slot_dollars}</li>)}</ul>
        </div>
      )}
    </Panel>
  );
}

export function Expenses() {
  const { token } = useAuth();
  const { data, error } = useLoad<{ items: Array<Record<string, string | number | boolean>> }>(token ? "/api/v1/expenses" : null);
  const [note, setNote] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/expenses", { method: "POST", body: JSON.stringify({ category: form.get("category"), amount_cents: Number(form.get("amount")), occurred_on: form.get("date"), business_use: form.get("business") === "on", note: form.get("note") }) }, token);
    setNote("Saved. Refresh to see it in the list.");
  }
  return (
    <Panel title="Expenses">
      {error && <ErrorText error={error} />}
      <form onSubmit={onSubmit} className="mb-3 grid gap-2 sm:grid-cols-2">
        <input name="category" required placeholder="Category" className="rounded border px-2 py-1" />
        <input name="amount" required type="number" min="1" placeholder="Amount in cents" className="rounded border px-2 py-1" />
        <input name="date" required type="date" className="rounded border px-2 py-1" />
        <label className="flex items-center gap-2"><input name="business" type="checkbox" defaultChecked /> Business use</label>
        <input name="note" placeholder="Note" className="rounded border px-2 py-1 sm:col-span-2" />
        <button className="rounded bg-ink px-3 py-1 text-paper" type="submit">Add expense</button>
      </form>
      {note && <p>{note}</p>}
      <ul>{(data?.items || []).map((row) => <li key={String(row.id)}>{row.category}: {row.amount_cents} cents · {row.business_use ? "business" : "personal"} · {row.parse_status}</li>)}</ul>
    </Panel>
  );
}

export function Tax() {
  const { token } = useAuth();
  const { data, error } = useLoad<Record<string, unknown>>(token ? "/api/v1/tax" : null);
  const [method, setMethod] = useState("mileage");
  async function save(next: string) {
    setMethod(next);
    await api("/api/v1/tax/method", { method: "PUT", body: JSON.stringify({ method: next }) }, token);
  }
  const assumptions = (data?.assumptions || []) as string[];
  return (
    <Panel title="Tax reserve">
      {error && <ErrorText error={error} />}
      <p className="rounded bg-amber-50 p-2 text-sm text-[#92400E]">{String(data?.disclaimer || "Educational estimate. Not a tax return.")}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Stat label="Method" value={String(data?.method || method)} hint="Mileage and actual vehicle costs are not deducted together" />
        <Stat label="Self-employment estimate" value={data ? `$${data.self_employment_tax}` : "Loading"} hint="Uses the published 15.3% rate when the jurisdiction is US" />
        <Stat label="Income-tax reserve" value={data ? `$${data.income_tax_reserve}` : "Loading"} hint="Flat demo rate, not an IRS bracket" />
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" className="rounded border px-2 py-1" onClick={() => save("mileage")}>Mileage method</button>
        <button type="button" className="rounded border px-2 py-1" onClick={() => save("actual")}>Actual cost method</button>
      </div>
      <ul className="mt-3 list-disc pl-5 text-sm">{assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
    </Panel>
  );
}

export function Remittance() {
  const { token } = useAuth();
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dollars = Number(new FormData(event.currentTarget).get("amount"));
    try {
      setResult(await api("/api/v1/remittance/compare", { method: "POST", body: JSON.stringify({ amount_cents: Math.round(dollars * 100) }) }, token));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quote failed");
    }
  }
  const quotes = (result?.quotes || []) as Array<Record<string, string | number | boolean>>;
  return (
    <Panel title="Remittance simulation">
      <p className="mb-2 rounded bg-amber-100 px-2 py-1 text-sm">Simulation only. No transfer is sent. The exchange rate is a labeled demo assumption.</p>
      <form onSubmit={onSubmit} className="flex gap-2"><label>USD<input name="amount" type="number" min="1" step="0.01" defaultValue="200" className="ml-2 rounded border px-2 py-1" /></label><button className="rounded bg-ink px-3 py-1 text-paper" type="submit">Compare</button></form>
      {error && <ErrorText error={error} />}
      <ul className="mt-3 space-y-2">{quotes.map((quote) => <li key={String(quote.provider_code)} className="rounded border p-2">{quote.provider_name}: recipient {quote.recipient_minor} {quote.recipient_currency} minor units, fee {quote.fee_cents} cents, about {quote.delivery_hours} hours. {String(quote.rate_label)}</li>)}</ul>
    </Panel>
  );
}

export function Career() {
  const { token } = useAuth();
  const { data, error } = useLoad<Record<string, unknown>>(token ? "/api/v1/career" : null);
  const options = (data?.options || []) as Array<Record<string, string | number | boolean>>;
  return (
    <Panel title="Career studio">
      {error && <ErrorText error={error} />}
      <p>{String(data?.runway_note || "")}</p>
      <p className="text-sm">Weekly study target: {String(data?.weekly_study_hours ?? "loading")} hours. These hours can be blocked on the shift planner.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">{options.map((item) => <article key={String(item.code)} className="rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]"><h2 className="font-semibold">{item.title}</h2><p className="text-sm text-[#64748B] dark:text-[#94A3B8]">Illustrative range ${item.salary_low}–${item.salary_high}. {item.salary_label}</p></article>)}</div>
      <ul className="mt-3 list-disc pl-5 text-sm">{((data?.credential_checklist || []) as string[]).map((item) => <li key={item}>{item}</li>)}</ul>
    </Panel>
  );
}

export function Copilot() {
  const { token } = useAuth();
  const [messages, setMessages] = useState<Array<{ role: string; text: string }>>([]);
  const [error, setError] = useState("");
  const prompts = [
    "How much did I actually earn?",
    "Which shift should I work?",
    "Why was this transaction flagged?",
    "How much can I allocate to savings?",
    "What is a monthly-style income range?",
    "How can I plan a family remittance?",
  ];
  async function ask(text: string) {
    setError("");
    setMessages((current) => [...current, { role: "you", text }]);
    try {
      const result = await api<{ answer: string }>("/api/v1/copilot/chat", { method: "POST", body: JSON.stringify({ message: text }) }, token);
      setMessages((current) => [...current, { role: "assistant", text: result.answer }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The assistant could not answer");
    }
  }
  return (
    <Panel title="AI assistant">
      <div className="mb-3 flex flex-wrap gap-2">{prompts.map((prompt) => <button key={prompt} type="button" className="rounded-full border border-line px-3 py-1 text-left text-sm" onClick={() => ask(prompt)}>{prompt}</button>)}</div>
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); const input = event.currentTarget.elements.namedItem("q") as HTMLInputElement; ask(input.value); input.value = ""; }}>
        <input name="q" aria-label="Question" className="w-full rounded border border-line px-2 py-1" />
        <button className="rounded bg-navy px-3 py-1 text-white" type="submit">Ask</button>
      </form>
      {error && <ErrorText error={error} />}
      <ol className="mt-3 space-y-2 text-sm">{messages.map((item, index) => <li key={index} className="rounded border border-line p-2"><span className="font-semibold">{item.role === "you" ? "You" : "GigPulse"}: </span>{item.text}</li>)}</ol>
    </Panel>
  );
}

export function Memory() {
  const { token } = useAuth();
  const { data, error, loading } = useLoad<Record<string, string | number>>(token ? "/api/v1/preferences" : null);
  const [note, setNote] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/preferences", { method: "PUT", body: JSON.stringify({ language: form.get("language"), savings_goal_cents: Number(form.get("goal")), work_note: form.get("work"), vehicle_note: form.get("vehicle"), remittance_note: form.get("remit"), career_note: form.get("career") }) }, token);
    setNote("Preferences saved.");
  }
  return (
    <Panel title="Account memory">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading saved preferences…</p>}
      <form key={String(data?.savings_goal_cents ?? "new")} onSubmit={onSubmit} className="grid gap-3 md:grid-cols-2">
        <label className="text-sm">Language<select name="language" defaultValue={String(data?.language || "en")} className="mt-1 block w-full rounded border px-2 py-1"><option value="en">English</option><option value="bn">Bangla</option><option value="es">Spanish</option></select></label>
        <label className="text-sm">Savings goal in cents<input name="goal" type="number" min="0" defaultValue={Number(data?.savings_goal_cents || 50000)} className="mt-1 block w-full rounded border px-2 py-1" /></label>
        <label className="text-sm">Work preferences<input name="work" defaultValue={String(data?.work_note || "")} className="mt-1 block w-full rounded border px-2 py-1" /></label>
        <label className="text-sm">Vehicle<input name="vehicle" defaultValue={String(data?.vehicle_note || "")} className="mt-1 block w-full rounded border px-2 py-1" /></label>
        <label className="text-sm">Remittance goal<input name="remit" defaultValue={String(data?.remittance_note || "")} className="mt-1 block w-full rounded border px-2 py-1" /></label>
        <label className="text-sm">Career goal<input name="career" defaultValue={String(data?.career_note || "")} className="mt-1 block w-full rounded border px-2 py-1" /></label>
        <div className="flex gap-2"><button className="rounded bg-navy px-3 py-1 text-white" type="submit">Save</button><button type="button" className="rounded border px-3 py-1" onClick={async () => { await api("/api/v1/preferences/reset", { method: "POST" }, token); setNote("Demo preferences reset."); }}>Reset</button></div>
      </form>
      {note && <p className="mt-2 text-sm">{note}</p>}
    </Panel>
  );
}

export function Transactions() {
  const { token } = useAuth();
  const { data, error, loading } = useLoad<{ items: Array<Record<string, string | number | boolean | null>> }>(token ? "/api/v1/transactions?limit=50" : null);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [query, setQuery] = useState("");
  async function open(id: string) {
    setSelected(await api(`/api/v1/transactions/${id}`, {}, token));
  }
  const rows = (data?.items || []).filter((row) => String(row.channel).includes(query.toLowerCase()) || String(row.id).includes(query));
  return (
    <Panel title="Transaction monitoring">
      {error && <ErrorText error={error} />}
      <p className="mb-2 text-sm text-[#64748B] dark:text-[#94A3B8]">Synthetic events only. A score requests review. It is not a finding of fraud. Fraud probability and review priority are different numbers.</p>
      <input aria-label="Search transactions" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search channel or id" className="mb-3 rounded border px-2 py-1" />
      {loading && <p>Loading transactions…</p>}
      {!loading && rows.length === 0 && <p>No synthetic transactions are stored for this account yet. Use the analyst replay control to create one.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-[#64748B]"><th>When</th><th>Channel</th><th>Amount</th><th>Score</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)} className="border-t border-[#E2E8F0] dark:border-[#263548]">
                <td className="py-2">{String(row.occurred_at).slice(0, 16)}</td>
                <td>{row.channel}</td>
                <td>${(Number(row.amount_cents) / 100).toFixed(2)}</td>
                <td><button type="button" className="underline" onClick={() => open(String(row.id))}><RiskBadge band={String(row.band || "clear")} /></button></td>
                <td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <aside className="mt-4 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#263548]">
          <h2 className="font-semibold">Transaction inspector</h2>
          <p className="text-sm">Fraud probability {String(selected.fraud_probability)}. Anomaly {String(selected.anomaly_score)}. Review priority {String(selected.review_priority)}. Action {String(selected.action)}.</p>
          <p className="text-sm">Model {String(selected.model_version)}. Policy {String(selected.policy_version)}.</p>
          <ul className="text-sm">{((selected.triggered_rules || []) as Array<{ name: string }>).map((rule) => <li key={rule.name}>Rule: {rule.name}</li>)}</ul>
          <ul className="text-sm">{((selected.shap || []) as Array<{ feature: string; contribution: number; direction: string }>).map((item) => <li key={item.feature}>{item.feature}: {item.contribution.toFixed(3)} ({item.direction})</li>)}</ul>
          <p className="text-sm">{String(selected.disclaimer)}</p>
          <button type="button" className="mt-2 rounded border px-2 py-1" onClick={() => setSelected(null)}>Close</button>
        </aside>
      )}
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
    <Panel title="Fraud alerts">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading alerts…</p>}
      <label className="text-sm">Severity <select value={severity} onChange={(event) => setSeverity(event.target.value)} className="ml-2 rounded border px-2 py-1"><option value="all">All</option><option value="high">High</option><option value="medium">Medium</option><option value="critical">Critical</option></select></label>
      {!loading && rows.length === 0 && <p className="mt-3">No alerts match this filter.</p>}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-[#475569]"><th>When</th><th>Severity</th><th>Score</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)} className="border-t border-[#E2E8F0]">
                <td className="py-2">{String(row.created_at).slice(0, 16)}</td>
                <td>{row.severity}</td>
                <td>{row.risk_score}</td>
                <td>{row.status}</td>
                <td><button type="button" className="rounded border px-2 py-1" onClick={() => openCase(String(row.id))}>Create case</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {message && <p className="mt-2 text-sm">{message}</p>}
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
    <Panel title="Investigations">
      {(alerts.error || cases.error) && <ErrorText error={alerts.error || cases.error} />}
      {error && <ErrorText error={error} />}
      <div className="flex flex-wrap gap-2">
        <select aria-label="Alert" value={alertId} onChange={(event) => setAlertId(event.target.value)} className="rounded border px-2 py-1">
          <option value="">Select an alert</option>
          {(alerts.data?.items || []).map((row) => <option key={row.id} value={row.id}>{row.severity} · {row.risk_score} · {row.id.slice(0, 8)}</option>)}
        </select>
        <button type="button" className="rounded bg-[#12304A] px-3 py-1 text-white" onClick={createCase}>Create case</button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {groups.map((status) => (
          <section key={status}>
            <h2 className="text-sm font-semibold uppercase text-[#475569]">{status.replaceAll("_", " ")}</h2>
            <ul>{(cases.data?.items || []).filter((row) => row.status === status).map((row) => <li key={String(row.id)}><button type="button" className="text-left text-sm underline" onClick={() => setActive(String(row.id))}>{row.title}</button></li>)}</ul>
          </section>
        ))}
      </div>
      {active && (
        <div className="mt-4 rounded border border-[#E2E8F0] p-3">
          <p className="text-sm">Selected case {active}. Decisions are not used as model ground truth.</p>
          <textarea aria-label="Investigation note" value={note} onChange={(event) => setNote(event.target.value)} className="mt-2 w-full rounded border px-2 py-1" />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="rounded border px-2 py-1" onClick={addNote}>Save note</button>
            <button type="button" className="rounded border px-2 py-1" onClick={() => move("under_review", "Review started.")}>Under review</button>
            <button type="button" className="rounded border px-2 py-1" onClick={() => move("false_positive", "Legitimate activity in the synthetic demo.")}>Resolve as legitimate</button>
            <button type="button" className="rounded border px-2 py-1" onClick={() => move("closed", "Closed after review.")}>Close</button>
          </div>
        </div>
      )}
      {info && <p className="mt-2 text-sm">{info}</p>}
    </Panel>
  );
}

export function Rules() {
  const { data, error, loading } = useLoad<{ items: Array<Record<string, string | number | boolean | Record<string, unknown>>> }>("/api/v1/rules");
  const [query, setQuery] = useState("");
  const rows = (data?.items || []).filter((row) => String(row.name).toLowerCase().includes(query.toLowerCase()));
  return (
    <Panel title="Rule engine">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading rules…</p>}
      {!loading && !error && rows.length === 0 && <p>No rules matched. An administrator demo can confirm the rule catalog is seeded.</p>}
      <input aria-label="Search rules" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search rules" className="mb-3 rounded border px-2 py-1" />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-[#475569]"><th>Name</th><th>Version</th><th>Severity</th><th>Weight</th><th>Active</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={String(row.id)} className="border-t"><td className="py-2">{String(row.name)}<p className="text-xs text-[#475569]">{String(row.description)}</p></td><td>{String(row.version)}</td><td>{String(row.severity)}</td><td>{String(row.weight)}</td><td>{row.active ? "Yes" : "No"}</td></tr>)}</tbody>
        </table>
      </div>
    </Panel>
  );
}

export function Models() {
  const { data, error, loading } = useLoad<{ items: Array<{ id: string; task: string; algorithm: string; status: string; sha256: string; metrics: Record<string, unknown>; feature_schema: string[] }> }>("/api/v1/models");
  return (
    <Panel title="Model registry">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading the registry…</p>}
      {!loading && (data?.items || []).length === 0 && <p>No champion is registered yet. Train artifacts must be present at startup.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {(data?.items || []).map((row) => (
          <article key={row.id} className="rounded-xl border border-[#E2E8F0] p-3">
            <h2 className="font-semibold">{row.task}: {row.algorithm}</h2>
            <p className="text-sm text-[#475569]">Status {row.status}. Features {row.feature_schema?.length ?? 0}. Hash {row.sha256?.slice(0, 12)}.</p>
            <p className="text-sm">Promotion stays on the server for administrators. This card is read-only.</p>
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
    <Panel title="Research metrics">
      {error && <ErrorText error={error} />}
      {loading && <p>Loading saved evaluation files…</p>}
      <p className="text-sm">These charts use the stored evaluation file. They are synthetic. A full precision-recall curve was not saved, so this page does not draw one.</p>
      <p className="mt-2 text-sm">Champion {fraud?.champion || "loading"}. Rows {fraud?.rows ?? "loading"}. Positive rate {fraud?.positive_rate ? `${(fraud.positive_rate * 100).toFixed(2)}%` : "loading"}. Income test MAE {income?.test?.mae ?? "loading"}.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={prBars}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="prAuc" fill="#12304A" name="Validation PR-AUC" /></BarChart></ResponsiveContainer></div>
        <div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={f2Bars}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="f2" fill="#087F8C" name="Test F2" /></BarChart></ResponsiveContainer></div>
      </div>
      {matrix && <p className="mt-3 text-sm">Supervised confusion matrix: true negative {matrix.tn}, false positive {matrix.fp}, false negative {matrix.fn}, true positive {matrix.tp}.</p>}
    </Panel>
  );
}

export function Watch() {
  const { token } = useAuth();
  const list = useLoad<{ items: Array<{ id: string; name: string; list_name: string }>; note: string }>(token ? "/api/v1/watchlist" : null);
  const [result, setResult] = useState<{ matches: Array<{ watchlist_name: string; score: number; requires_human_review: boolean }>; note: string } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    const next = await api<{ matches: Array<{ watchlist_name: string; score: number; requires_human_review: boolean }>; note: string }>("/api/v1/watchlist/screen", { method: "POST", body: JSON.stringify({ name }) }, token);
    setResult(next);
    setHistory((current) => [`${name}: ${next.matches.length} possible match(es)`, ...current].slice(0, 6));
  }
  return (
    <Panel title="Synthetic watchlist">
      {list.error && <ErrorText error={list.error} />}
      <p className="text-sm">{list.data?.note}</p>
      <ul className="my-3 text-sm">{(list.data?.items || []).map((row) => <li key={row.id}>{row.name} · {row.list_name} · human review required</li>)}</ul>
      <form onSubmit={onSubmit} className="flex gap-2"><input name="name" aria-label="Name to screen" className="rounded border px-2 py-1" placeholder="Samira Q. Demo" /><button className="rounded bg-[#12304A] px-3 py-1 text-white" type="submit">Screen</button></form>
      {result && <p className="mt-3 text-sm">{result.matches.length ? result.matches.map((match) => `${match.watchlist_name} similarity ${(match.score * 100).toFixed(0)}%, review required`).join("; ") : "No match at the configured threshold."} {result.note}</p>}
      {history.length > 0 && <ul className="mt-2 text-sm">{history.map((item) => <li key={item}>{item}</li>)}</ul>}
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
    <Panel title="AML-inspired monitoring">
      {(me.loading || catalog.loading || profile.loading) && <p>Loading the synthetic profile…</p>}
      {profile.error && <ErrorText error={profile.error} />}
      {staff && (
        <label className="mb-3 block text-sm">Synthetic profile
          <select className="mt-1 block rounded border px-2 py-1" value={picked} onChange={(event) => setPicked(event.target.value)}>
            {(catalog.data?.items || []).map((row) => <option key={row.user_id} value={row.user_id}>{row.legal_name}</option>)}
          </select>
        </label>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="Profile completeness" value={completeness} hint="Share of name, year, city, country, and review status" />
        <Stat label="Review status" value={String(profile.data?.review_status || "Loading")} hint="Synthetic status only" />
        <Stat label="City" value={String(profile.data?.city || "Loading")} hint="No passport or immigration document is stored" />
      </div>
      <p className="mt-3 text-sm">{String(profile.data?.note || "This module is educational. It is not certified AML software.")}</p>
    </Panel>
  );
}

export function Admin() {
  const { data, error } = useLoad<{ items: Array<Record<string, string | boolean>> }>("/api/v1/admin/users");
  const status = useLoad<Record<string, string | number | boolean>>("/api/v1/admin/status");
  return <Panel title="Administration">{error && <ErrorText error={error} />}<p>Audit chain ok: {String(status.data?.audit_ok)}. Events {String(status.data?.events)}.</p><ul>{(data?.items || []).map((row) => <li key={String(row.id)}>{row.full_name} · {row.role} · {row.is_active ? "active" : "inactive"}</li>)}</ul></Panel>;
}

export function Audit() {
  const verify = useLoad<Record<string, string | number | boolean | null>>("/api/v1/audit/verify");
  const events = useLoad<{ items: Array<{ seq: number; action: string; event_hash: string }> }>("/api/v1/audit?limit=8");
  return (
    <Panel title="Audit chain">
      {(verify.error || events.error) && <ErrorText error={verify.error || events.error} />}
      {verify.loading && <p>Checking the hash chain…</p>}
      <p>Hash chain {verify.data?.ok ? "matches" : verify.data ? "does not match" : "still loading"} across {String(verify.data?.checked ?? "…")} events. This detects a changed row. It is not immutable storage.</p>
      <ul className="mt-3 text-sm">{(events.data?.items || []).map((row) => <li key={row.seq}>{row.seq}. {row.action} · {row.event_hash.slice(0, 12)}</li>)}</ul>
    </Panel>
  );
}

export function SecurityPage() {
  return <Panel title="Security controls"><ul className="list-disc pl-5"><li>Passwords are hashed with bcrypt.</li><li>Access tokens expire. Refresh tokens are a separate type.</li><li>Roles are checked on the server.</li><li>Account numbers are stored masked.</li><li>The local JWT secret in `.env.example` is a demo default and must be replaced before any shared deployment.</li></ul></Panel>;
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
  return (
    <Panel title={title}>
      <nav aria-label="Documentation sections" className="mb-4 flex flex-wrap gap-2">
        {DOC_LINKS.map(([id, label]) => <a key={id} className="rounded border border-[#E2E8F0] px-2 py-1 text-sm text-[#087F8C]" href={id === "implementation" ? "/docs" : `/docs/${id}`}>{label}</a>)}
      </nav>
      {loading && <p>Loading this document…</p>}
      {error && <ErrorText error={error} />}
      {!loading && !error && !data?.markdown && <p>This document has no stored text.</p>}
      <article className="max-w-3xl space-y-2 text-sm leading-6">
        {(data?.markdown || "").split("\n").map((line, index) => {
          if (line.startsWith("# ")) return <h2 key={index} className="pt-2 text-xl font-semibold">{line.slice(2)}</h2>;
          if (line.startsWith("## ")) return <h3 key={index} className="pt-2 text-lg font-semibold">{line.slice(3)}</h3>;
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
  return <Panel title="From Gig Earnings to Financial Crime Intelligence"><button type="button" className="rounded bg-pine px-3 py-2 text-white" onClick={run}>Run the synthetic walkthrough</button>{error && <ErrorText error={error} />}<ol className="mt-3 list-decimal pl-5">{log.map((item) => <li key={item}>{item}</li>)}</ol></Panel>;
}

export function Pitch() {
  return <Panel title="Pitch"><ol className="list-decimal space-y-2 pl-5"><li>Gig workers see gross pay, not true net.</li><li>GigPulse separates fees, operating cost, tax reserve, and unique hours.</li><li>A trained model forecasts hourly net and is compared with a median baseline.</li><li>OR-Tools builds a week that keeps a rest day.</li><li>RiskShield scores synthetic events with rules, a forest, and an isolation forest.</li><li>An analyst records a decision. The audit hash chain records it.</li><li>Nothing here is a bank integration, a sanction screen, or a tax filing.</li></ol></Panel>;
}

export function Mileage() {
  const { token } = useAuth();
  const { data, error } = useLoad<{ items: Array<Record<string, string | number>> }>(token ? "/api/v1/mileage" : null);
  const [note, setNote] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api("/api/v1/mileage", { method: "POST", body: JSON.stringify({ occurred_on: form.get("date"), miles: Number(form.get("miles")), purpose: form.get("purpose") }) }, token);
    setNote("Mileage saved. Refresh to see it.");
  }
  return <Panel title="Mileage">{error && <ErrorText error={error} />}<form onSubmit={onSubmit} className="mb-3 flex flex-wrap gap-2"><input name="date" type="date" required className="rounded border px-2 py-1" /><input name="miles" type="number" min="0" step="0.1" required placeholder="Miles" className="rounded border px-2 py-1" /><input name="purpose" placeholder="Purpose" className="rounded border px-2 py-1" /><button className="rounded bg-navy px-3 py-1 text-white" type="submit">Add</button></form>{note && <p>{note}</p>}<ul>{(data?.items || []).map((row) => <li key={String(row.id)}>{row.occurred_on}: {row.miles} miles · {row.purpose}</li>)}</ul></Panel>;
}

export function Savings() {
  const { data, error } = useLoad<Record<string, unknown>>(useAuth().token ? "/api/v1/dashboard/worker" : null);
  const prefs = useLoad<Record<string, number>>(useAuth().token ? "/api/v1/preferences" : null);
  const reserve = Number(data?.reserve || 0);
  const goal = Number(prefs.data?.savings_goal_cents || 50000) / 100;
  const progress = goal > 0 ? Math.min(100, (reserve / goal) * 100) : 0;
  return <Panel title="Savings">{error && <ErrorText error={error} />}<p>Reserve ${reserve.toFixed(2)} of a ${goal.toFixed(2)} goal.</p><div className="mt-2 h-3 overflow-hidden rounded bg-slate-200" aria-label="Savings progress"><div className="h-full bg-pine" style={{ width: `${progress}%` }} /></div><p className="mt-2 text-sm">Progress uses true-net reserve floored at zero. It is not a bank balance.</p></Panel>;
}

export function Cashflow() {
  const { data, error } = useLoad<Record<string, unknown>>(useAuth().token ? "/api/v1/cashflow" : null);
  const categories = (data?.expense_categories || []) as Array<{ category: string; amount_cents: number }>;
  return <Panel title="Cash flow">{error && <ErrorText error={error} />}<p>True net ${String(data?.true_net ?? "—")}. Tax reserve ${String(data?.tax_reserve ?? "—")}.</p><ul className="mt-2">{categories.map((row) => <li key={row.category}>{row.category}: {dollarsFromCents(row.amount_cents)}</li>)}</ul><p className="mt-2 text-sm">{String(data?.note || "")}</p></Panel>;
}

export function RiskHome() {
  const { role, token } = useAuth();
  const overview = useLoad<Record<string, unknown>>(token && (role === "analyst" || role === "admin") ? "/api/v1/risk/overview" : null);
  const alerts = useLoad<{ items: Array<{ severity: string }> }>(token && (role === "analyst" || role === "admin") ? "/api/v1/alerts" : null);
  const [replay, setReplay] = useState<Record<string, unknown> | null>(null);
  const scenarios = [
    ["normal_payout", "Normal payout", "A routine gig payout on the known device."],
    ["duplicate_payout", "Duplicate payout", "The same payout posted twice within a minute."],
    ["burst", "Rapid transfer sequence", "Five transfers from a new device and beneficiary."],
    ["legitimate_repeat", "Legitimate repeated transfer", "Two small expenses close together."],
  ] as const;
  async function run(scenario: string) {
    const result = await api<{ events: Array<Record<string, unknown>> }>("/api/v1/demo/replay", { method: "POST", body: JSON.stringify({ scenario }) }, token);
    setReplay(result.events[result.events.length - 1]);
    await overview.reload();
  }
  const severityBars = ["low", "medium", "high", "critical"].map((name) => ({ name, count: (alerts.data?.items || []).filter((row) => row.severity === name).length }));
  if (role !== "analyst" && role !== "admin") return <Transactions />;
  const top = (overview.data?.top_rules || []) as Array<{ name: string; count: number }>;
  return (
    <div className="space-y-4">
      <Panel title="RiskShield">
        {overview.error && <ErrorText error={overview.error} />}
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Monitored transactions" value={overview.loading ? "Loading" : String(overview.data?.transactions ?? 0)} />
          <Stat label="High-risk events" value={overview.loading ? "Loading" : String(overview.data?.high_risk ?? 0)} />
          <Stat label="Open alerts" value={overview.loading ? "Loading" : String(overview.data?.open_alerts ?? 0)} />
          <Stat label="Active investigations" value={overview.loading ? "Loading" : String(overview.data?.open_cases ?? 0)} />
          <Stat label="Resolved cases" value={overview.loading ? "Loading" : String(overview.data?.resolved_cases ?? 0)} />
          <Stat label="Model latency p95" value={overview.data?.recent_model_latency_p95_ms == null ? "No sample yet" : `${Number(overview.data.recent_model_latency_p95_ms).toFixed(2)} ms`} hint="From recent prediction logs, not a new benchmark" />
        </div>
        <p className="mt-3 text-sm">Model {String(overview.data?.model_version || "loading")}. Active rules {String(overview.data?.active_rules ?? "loading")}. Health {overview.error ? "degraded" : "ready"}.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] p-3">
            <h2 className="mb-2 text-base font-semibold">Frequently triggered rules</h2>
            {top.length === 0 ? <p className="text-sm">No rule triggers in the current records.</p> : (
              <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={top.map((row) => ({ name: row.name, count: row.count }))}><XAxis dataKey="name" interval={0} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#087F8C" name="Triggers" /></BarChart></ResponsiveContainer></div>
            )}
          </div>
          <div className="rounded-xl border border-[#E2E8F0] p-3">
            <h2 className="mb-2 text-base font-semibold">Alert severity</h2>
            <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={severityBars}><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Bar dataKey="count" fill="#12304A" name="Alerts" /></BarChart></ResponsiveContainer></div>
          </div>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {scenarios.map(([id, title, body]) => <button key={id} type="button" className="rounded-xl border border-[#E2E8F0] p-3 text-left" onClick={() => run(id)}><span className="font-semibold">{title}</span><span className="mt-1 block text-sm text-[#475569]">{body}</span></button>)}
        </div>
        {replay && <p className="mt-2 text-sm">Synthetic event {String(replay.event_id)}. Fraud probability {String(replay.ml_probability)}. Anomaly {String(replay.anomaly_score)}. Review score {String(replay.risk_score)}. Rules {((replay.triggered_rules || []) as Array<{ name: string }>).map((rule) => rule.name).join(", ") || "none"}. Alert {String(replay.alert_id || "none")}.</p>}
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
