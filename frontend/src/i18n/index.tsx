import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState
} from 'react';
import { LOCALES, LOCALE_LABELS, type Locale, MESSAGES } from './messages';

const STORAGE_KEY = 'locale';

type Params = Record<string, string | number>;

export interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, params?: Params) => string;
  plural: (key: string, count: number, params?: Params) => string;
  formatDateTime: (iso: string) => string;
  formatRelative: (iso: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function detectLocale(): Locale {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored && LOCALES.includes(stored as Locale)) {
    return stored as Locale;
  }

  const language = window.navigator.language.toLowerCase();
  if (language.startsWith('pt')) {
    return 'pt-BR';
  }
  if (language.startsWith('es')) {
    return 'es';
  }
  return 'en';
}

function interpolate(template: string, params?: Params): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match
  );
}

export function translate(
  locale: Locale,
  key: string,
  params?: Params
): string {
  const messages = MESSAGES[locale];
  const template = messages[key] ?? MESSAGES.en[key] ?? key;
  return interpolate(template, params);
}

export function translatePlural(
  locale: Locale,
  key: string,
  count: number,
  params?: Params
): string {
  const suffix = count === 1 ? 'one' : 'other';
  return translate(locale, `${key}.${suffix}`, { count, ...params });
}

export function formatRelative(
  locale: Locale,
  iso: string,
  now = Date.now()
): string {
  const value = new Date(iso).getTime();
  if (Number.isNaN(value)) {
    return '';
  }

  const minutes = Math.max(0, Math.floor((now - value) / 60_000));

  if (minutes < 1) {
    return translate(locale, 'relative.now');
  }
  if (minutes < 60) {
    return translate(locale, 'relative.minutes', { count: minutes });
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return translate(locale, 'relative.hours', { count: hours });
  }

  return translate(locale, 'relative.days', { count: Math.floor(hours / 24) });
}

export function formatDateTime(locale: Locale, iso: string): string {
  return new Date(iso).toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const initial = detectLocale();
    document.documentElement.lang = initial;
    return initial;
  });

  const setLocale = useCallback((next: Locale) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next;
    setLocaleState(next);
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale,
      t: (key, params) => translate(locale, key, params),
      plural: (key, count, params) =>
        translatePlural(locale, key, count, params),
      formatDateTime: (iso) => formatDateTime(locale, iso),
      formatRelative: (iso) => formatRelative(locale, iso)
    }),
    [locale, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return context;
}

export function localeLabel(locale: Locale): string {
  return LOCALE_LABELS[locale].name;
}
