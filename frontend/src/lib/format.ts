export function centsToChartDollars(cents: number): number {
  return cents / 100;
}

export function dollarsFromCents(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(centsToChartDollars(cents));
}

export function riskLabel(band: string | null | undefined): string {
  if (band === "low") return "Low";
  if (band === "moderate") return "Moderate";
  if (band === "high") return "High";
  if (band === "critical") return "Critical";
  if (!band || band === "clear") return "Clear";
  return band;
}

export function riskClass(band: string | null | undefined): string {
  if (band === "low" || band === "clear") return "bg-emerald-100 text-pine border-emerald-300";
  if (band === "moderate") return "bg-amber-100 text-clay border-amber-300";
  if (band === "high" || band === "critical") return "bg-red-100 text-brick border-red-300";
  return "bg-stone-100 text-ink border-stone-300";
}
