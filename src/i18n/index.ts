import { ca } from "./ca";
import { cs } from "./cs";
import { da } from "./da";
import { de } from "./de";
import { el } from "./el";
import { en } from "./en";
import { es } from "./es";
import { fi } from "./fi";
import { fr } from "./fr";
import { hr } from "./hr";
import { hu } from "./hu";
import { it } from "./it";
import { nl } from "./nl";
import { no } from "./no";
import { pl } from "./pl";
import { pt } from "./pt";
import { ro } from "./ro";
import { ru } from "./ru";
import { sk } from "./sk";
import { sl } from "./sl";
import { sv } from "./sv";
import { tr } from "./tr";
import { uk } from "./uk";
import type { Dictionary, Locale, TranslationKey } from "./types";

export type { Locale, TranslationKey, Dictionary };

export const LOCALES: Locale[] = [
  "fr",
  "en",
  "es",
  "it",
  "pt",
  "de",
  "nl",
  "ca",
  "hr",
  "cs",
  "da",
  "fi",
  "el",
  "hu",
  "no",
  "pl",
  "ro",
  "ru",
  "sk",
  "sl",
  "sv",
  "tr",
  "uk",
];

export const LOCALE_LABELS: Record<Locale, string> = {
  fr: "Français",
  en: "English",
  es: "Español",
  it: "Italiano",
  pt: "Português",
  de: "Deutsch",
  nl: "Nederlands",
  ca: "Català",
  hr: "Hrvatski",
  cs: "Čeština",
  da: "Dansk",
  fi: "Suomi",
  el: "Ελληνικά",
  hu: "Magyar",
  no: "Norsk",
  pl: "Polski",
  ro: "Română",
  ru: "Русский",
  sk: "Slovenčina",
  sl: "Slovenščina",
  sv: "Svenska",
  tr: "Türkçe",
  uk: "Українська",
};

const dictionaries: Record<Locale, Dictionary> = {
  fr,
  en,
  es,
  it,
  pt,
  de,
  nl,
  ca,
  hr,
  cs,
  da,
  fi,
  el,
  hu,
  no,
  pl,
  ro,
  ru,
  sk,
  sl,
  sv,
  tr,
  uk,
};

const LOCALE_ALIASES: Record<string, string> = {
  nb: "no",
  nn: "no",
};

export function isLocale(value: string | null | undefined): value is Locale {
  return !!value && (LOCALES as string[]).includes(value);
}

export function matchLocale(languageCodes: (string | null | undefined)[]): Locale {
  for (const raw of languageCodes) {
    if (!raw) continue;
    const code = raw.trim().toLowerCase().split(/[-_]/)[0];
    const mapped = LOCALE_ALIASES[code] || code;
    if (isLocale(mapped)) return mapped;
  }
  return "en";
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  let text = dictionaries[locale]?.[key] ?? dictionaries.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }
  return text;
}
