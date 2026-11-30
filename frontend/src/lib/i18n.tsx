import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

const copy = {
  en: {
    income: "Total income",
    net: "True net income",
    hourly: "Net hourly earnings",
    expenses: "Expenses",
    reserve: "Available financial reserve",
    safety: "Transaction safety status",
    demo: "Synthetic demo",
  },
  bn: {
    income: "মোট আয়",
    net: "প্রকৃত নিট আয়",
    hourly: "ঘণ্টাপ্রতি নিট আয়",
    expenses: "ব্যয়",
    reserve: "উপলব্ধ আর্থিক রিজার্ভ",
    safety: "লেনদেনের নিরাপত্তা অবস্থা",
    demo: "কৃত্রিম ডেমো",
  },
  es: {
    income: "Ingreso total",
    net: "Ingreso neto real",
    hourly: "Ganancia neta por hora",
    expenses: "Gastos",
    reserve: "Reserva financiera disponible",
    safety: "Estado de seguridad de transacciones",
    demo: "Demostracion sintetica",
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
