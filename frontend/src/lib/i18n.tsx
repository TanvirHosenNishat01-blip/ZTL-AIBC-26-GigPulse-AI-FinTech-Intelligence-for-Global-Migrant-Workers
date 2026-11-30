import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

const copy = {
  en: {
    income: "Gross income", net: "True net income", hourly: "Net hourly earnings", expenses: "Total expenses", reserve: "Available financial reserve", safety: "Transaction safety status", workerWorkspace: "Worker workspace", analystWorkspace: "Analyst workspace", adminWorkspace: "Administrator workspace",
    menu: "Menu", language: "Language", theme: "Theme", signIn: "Sign in", overview: "Overview", earnings: "Earnings", shifts: "Smart Shift Planner", money: "Financial management", mileage: "Mileage", tax: "Tax planning", savings: "Savings", cashflow: "Cash flow", remittance: "Remittance", assistant: "AI assistant", more: "More", memory: "Account memory", career: "Career", docs: "Documentation",
    riskOverview: "Risk overview", live: "Live transactions", alerts: "Fraud alerts", investigations: "Investigations", aml: "AML and screening", watchlist: "Watchlist", models: "Model operations", rules: "Rule management", users: "Users and permissions", audit: "Audit and security", security: "Security",
    restricted: "This area is for the analyst or admin demo", restrictedBody: "The worker demo does not call analyst APIs. Open the analyst demo to review alerts and cases.", openAnalyst: "Open analyst demo",
  },
  bn: {
    income: "মোট আয়", net: "প্রকৃত নিট আয়", hourly: "ঘণ্টাপ্রতি নিট আয়", expenses: "মোট ব্যয়", reserve: "উপলব্ধ আর্থিক রিজার্ভ", safety: "লেনদেনের নিরাপত্তা অবস্থা", workerWorkspace: "কর্মী ওয়ার্কস্পেস", analystWorkspace: "বিশ্লেষক ওয়ার্কস্পেস", adminWorkspace: "প্রশাসক ওয়ার্কস্পেস",
    menu: "মেনু", language: "ভাষা", theme: "থিম", signIn: "প্রবেশ", overview: "সারাংশ", earnings: "আয়", shifts: "স্মার্ট শিফট পরিকল্পনা", money: "আর্থিক ব্যবস্থাপনা", mileage: "মাইলেজ", tax: "কর পরিকল্পনা", savings: "সঞ্চয়", cashflow: "নগদ প্রবাহ", remittance: "রেমিট্যান্স", assistant: "এআই সহকারী", more: "আরও", memory: "অ্যাকাউন্ট মেমরি", career: "ক্যারিয়ার", docs: "নথি",
    riskOverview: "ঝুঁকির সারাংশ", live: "লাইভ লেনদেন", alerts: "জালিয়াতি সতর্কতা", investigations: "তদন্ত", aml: "এএমএল ও স্ক্রিনিং", watchlist: "ওয়াচলিস্ট", models: "মডেল অপারেশন", rules: "নিয়ম ব্যবস্থাপনা", users: "ব্যবহারকারী", audit: "অডিট ও নিরাপত্তা", security: "নিরাপত্তা",
    restricted: "এই অংশ বিশ্লেষক বা অ্যাডমিন ডেমোর জন্য", restrictedBody: "কর্মী ডেমো বিশ্লেষক এপিআই কল করে না। সতর্কতা দেখতে বিশ্লেষক ডেমো খুলুন।", openAnalyst: "বিশ্লেষক ডেমো খুলুন",
  },
  es: {
    income: "Ingreso bruto", net: "Ingreso neto real", hourly: "Ganancia neta por hora", expenses: "Gastos totales", reserve: "Reserva financiera disponible", safety: "Estado de seguridad", workerWorkspace: "Espacio del trabajador", analystWorkspace: "Espacio del analista", adminWorkspace: "Espacio del administrador",
    menu: "Menu", language: "Idioma", theme: "Tema", signIn: "Entrar", overview: "Resumen", earnings: "Ingresos", shifts: "Planificador de turnos", money: "Gestion financiera", mileage: "Kilometraje", tax: "Plan fiscal", savings: "Ahorro", cashflow: "Flujo de caja", remittance: "Remesas", assistant: "Asistente", more: "Mas", memory: "Memoria de cuenta", career: "Carrera", docs: "Documentacion",
    riskOverview: "Resumen de riesgo", live: "Transacciones", alerts: "Alertas", investigations: "Investigaciones", aml: "AML y cribado", watchlist: "Lista", models: "Modelos", rules: "Reglas", users: "Usuarios", audit: "Auditoria", security: "Seguridad",
    restricted: "Esta zona es para el demo de analista o admin", restrictedBody: "El demo de trabajador no llama APIs de analista.", openAnalyst: "Abrir demo de analista",
  },
} as const;

type Language = keyof typeof copy;

const LanguageContext = createContext<{ language: Language; setLanguage: (value: Language) => void; t: { [K in keyof (typeof copy)["en"]]: string } }>({
  language: "en",
  setLanguage: () => undefined,
  t: copy.en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const value = useMemo(() => ({ language, setLanguage, t: copy[language] }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  return useContext(LanguageContext);
}
