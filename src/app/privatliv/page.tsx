import type { Metadata } from "next";
import type { Locale } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { PrivacyDa } from "./privacy-da";
import { PrivacyEn } from "./privacy-en";

const META: Record<Locale, Metadata> = {
  da: { title: "Privatlivspolitik", description: "Sådan behandler lwn.dk dine personoplysninger." },
  en: { title: "Privacy policy", description: "How lwn.dk processes your personal data." },
};

export async function generateMetadata(): Promise<Metadata> {
  return META[await getLocale()];
}

/** Den danske udgave er den gældende; den engelske er en oversættelse */
export default async function PrivatlivPage() {
  return (await getLocale()) === "en" ? <PrivacyEn /> : <PrivacyDa />;
}
