"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_LOCALE, dictionaries, type Locale } from "./index";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Sættes i rodlayoutet med sproget fra serveren, så klientkomponenter bruger samme sprog */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);
export const useT = () => dictionaries[useContext(LocaleContext)];
