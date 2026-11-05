import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { localeLabel, useI18n } from '../../i18n';
import { LOCALES, LOCALE_LABELS } from '../../i18n/messages';
import { ChevronDownIcon, GlobeIcon } from '../ui/icons';
import styles from './LanguageMenu.module.css';

export function LanguageMenu() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, LOCALES.indexOf(locale))
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) {
      buttonRef.current?.focus();
    }
  };

  const openMenu = () => {
    setActiveIndex(Math.max(0, LOCALES.indexOf(locale)));
    setOpen(true);
  };

  const select = (index: number) => {
    const next = LOCALES[index];
    if (next) {
      setLocale(next);
    }
    close();
  };

  useEffect(() => {
    if (!open) return;

    itemRefs.current[activeIndex]?.focus();

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, activeIndex]);

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('header.language', { name: localeLabel(locale) })}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            openMenu();
          }
        }}
      >
        <GlobeIcon size={13} />
        <span className={styles.code}>{LOCALE_LABELS[locale].short}</span>
        <ChevronDownIcon size={7} />
      </button>

      {open && (
        <div
          className={styles.menu}
          role="menu"
          aria-label={t('header.languageLabel')}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              close();
              return;
            }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              const next =
                (activeIndex + step + LOCALES.length) % LOCALES.length;
              setActiveIndex(next);
              itemRefs.current[next]?.focus();
              return;
            }
            if (event.key === 'Tab') {
              setOpen(false);
            }
          }}
        >
          {LOCALES.map((item, index) => {
            const selected = item === locale;
            return (
              <button
                key={item}
                ref={(element) => {
                  itemRefs.current[index] = element;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={index === activeIndex ? 0 : -1}
                className={`${styles.item} ${selected ? styles.itemActive : ''}`}
                onClick={() => select(index)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <span className={styles.check} aria-hidden="true">
                  {selected && <Check size={13} />}
                </span>
                <span className={styles.name}>{LOCALE_LABELS[item].name}</span>
                <span className={styles.short} aria-hidden="true">
                  {LOCALE_LABELS[item].short}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
