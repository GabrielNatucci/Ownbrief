import styles from './Monogram.module.css';

interface MonogramProps {
  initials: string;
  color: string;
  large?: boolean;
}

export function Monogram({ initials, color, large = false }: MonogramProps) {
  return (
    <span
      className={`${styles.monogram} ${large ? styles.large : ''}`}
      style={{ background: color }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
