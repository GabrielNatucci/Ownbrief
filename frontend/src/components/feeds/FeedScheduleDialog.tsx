import { Plus, X } from 'lucide-react';
import { type FormEvent, useLayoutEffect, useRef, useState } from 'react';
import {
  type FeedSchedule,
  type FeedScheduleWrite,
  getFeedSchedule,
  saveFeedSchedule
} from '../../api/feedSchedule';
import { useResource } from '../../hooks/useResource';
import { useI18n } from '../../i18n';
import styles from './FeedScheduleDialog.module.css';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const TIME_PATTERN = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

interface DialogProps {
  onClose: () => void;
  onSaved: () => void;
}

export function FeedScheduleDialog({ onClose, onSaved }: DialogProps) {
  const { t } = useI18n();
  const { data, error, reload } = useResource(getFeedSchedule, 'feed-schedule');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const close = () => {
    if (!saving.current) onClose();
  };

  const save = async (schedule: FeedScheduleWrite) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setSaveError(false);
    try {
      await saveFeedSchedule(schedule);
      onSaved();
    } catch {
      setSaveError(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="feed-schedule-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className={styles.header}>
        <h2 id="feed-schedule-title">{t('feedSchedule.title')}</h2>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={t('common.close')}
          onClick={close}
          disabled={busy}
        >
          <X size={16} />
        </button>
      </header>
      {data ? (
        <FeedScheduleForm
          schedule={data}
          busy={busy}
          saveError={saveError}
          onClose={close}
          onSave={save}
        />
      ) : (
        <div className={styles.body}>
          {error ? (
            <>
              <p role="alert" className={styles.error}>
                {t('feedSchedule.loadError')}
              </p>
              <button
                className={styles.secondary}
                type="button"
                onClick={() => reload()}
              >
                {t('common.retry')}
              </button>
            </>
          ) : (
            <output>{t('common.loading')}</output>
          )}
        </div>
      )}
    </dialog>
  );
}

interface FormProps {
  schedule: FeedSchedule;
  busy: boolean;
  saveError: boolean;
  onClose: () => void;
  onSave: (schedule: FeedScheduleWrite) => Promise<void>;
}

function FeedScheduleForm({
  schedule,
  busy,
  saveError,
  onClose,
  onSave
}: FormProps) {
  const { t, locale } = useI18n();
  const [enabled, setEnabled] = useState(schedule.enabled);
  const [frequency, setFrequency] = useState(schedule.frequency);
  const [weekdays, setWeekdays] = useState(schedule.weekdays);
  const [times, setTimes] = useState(() =>
    schedule.times.map((value, id) => ({ id, value }))
  );
  const nextTimeId = useRef(times.length);
  const [validationError, setValidationError] = useState<string>();
  const weekdayName = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    timeZone: 'UTC'
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const values = times.map((time) => time.value);
    if (values.some((value) => !TIME_PATTERN.test(value))) {
      setValidationError('feedSchedule.invalidTime');
      return;
    }
    if (frequency === 'weekly' && weekdays.length === 0) {
      setValidationError('feedSchedule.missingDays');
      return;
    }
    setValidationError(undefined);
    void onSave({
      enabled,
      frequency,
      times: [...new Set(values)],
      weekdays: frequency === 'weekly' ? weekdays : []
    });
  };

  return (
    <form onSubmit={submit}>
      <fieldset className={styles.body} disabled={busy}>
        <p className={styles.note}>{t('feedSchedule.shared')}</p>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          {t('feedSchedule.enabled')}
        </label>
        <label className={styles.field}>
          {t('feedSchedule.frequency')}
          <select
            value={frequency}
            onChange={(event) =>
              setFrequency(event.target.value === 'weekly' ? 'weekly' : 'daily')
            }
          >
            <option value="daily">{t('feedSchedule.daily')}</option>
            <option value="weekly">{t('feedSchedule.weekly')}</option>
          </select>
        </label>
        {frequency === 'weekly' && (
          <fieldset className={styles.weekdays}>
            <legend>{t('feedSchedule.weekdays')}</legend>
            {WEEKDAYS.map((day) => (
              <label className={styles.check} key={day}>
                <input
                  type="checkbox"
                  checked={weekdays.includes(day)}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setWeekdays((current) =>
                      checked
                        ? [...current, day]
                        : current.filter((item) => item !== day)
                    );
                  }}
                />
                {weekdayName.format(Date.UTC(2024, 0, 1 + day))}
              </label>
            ))}
          </fieldset>
        )}
        <fieldset className={styles.times}>
          <legend>{t('feedSchedule.times')}</legend>
          {times.map(({ id, value }, index) => (
            <div className={styles.timeRow} key={id}>
              <input
                type="time"
                aria-label={t('feedSchedule.time', { count: index + 1 })}
                value={value}
                onChange={(event) => {
                  const next = event.target.value;
                  setTimes((current) =>
                    current.map((item) =>
                      item.id === id ? { id, value: next } : item
                    )
                  );
                }}
              />
              <button
                type="button"
                className={styles.iconButton}
                aria-label={t('feedSchedule.removeTime', { count: index + 1 })}
                disabled={times.length === 1}
                onClick={() =>
                  setTimes((current) =>
                    current.filter((item) => item.id !== id)
                  )
                }
              >
                <X size={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className={styles.secondary}
            disabled={times.length >= 1440}
            onClick={() => {
              const id = nextTimeId.current++;
              setTimes((current) => [...current, { id, value: '' }]);
            }}
          >
            <Plus size={14} />
            {t('feedSchedule.addTime')}
          </button>
        </fieldset>
        <p className={styles.note}>
          {t('feedSchedule.timezone', { timezone: schedule.timezone })}
        </p>
        {(validationError || saveError) && (
          <p className={styles.error} role="alert">
            {t(validationError ?? 'feedSchedule.saveError')}
          </p>
        )}
      </fieldset>
      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.secondary}
          onClick={onClose}
          disabled={busy}
        >
          {t('common.cancel')}
        </button>
        <button type="submit" className={styles.save} disabled={busy}>
          {t(busy ? 'feedSchedule.saving' : 'feedSchedule.save')}
        </button>
      </footer>
    </form>
  );
}
