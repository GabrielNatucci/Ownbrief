import styles from './CountBadge.module.css';

interface CountBadgeProps {
  count: number;
  accent?: boolean;
}

export function CountBadge({ count, accent = false }: CountBadgeProps) {
  return (
    <span
      className={`${styles.badge} ${accent ? styles.accent : ''}`}
      aria-hidden="true"
    >
      {count}
    </span>
  );
}
