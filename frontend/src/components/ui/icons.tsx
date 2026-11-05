interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true
});

export function UnreadIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="5.5" />
    </svg>
  );
}

export function AllArticlesIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
      <path d="M2.5 6.5h11M6.5 2.5v11" />
    </svg>
  );
}

export function StarIcon({
  size = 14,
  className,
  filled = false
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      {...base(size)}
      aria-hidden="true"
      className={className}
      fill={filled ? 'currentColor' : 'none'}
    >
      <path d="M8 2.5l1.7 3.6 3.8.5-2.8 2.7.7 3.9L8 11.4l-3.4 1.8.7-3.9L2.5 6.6l3.8-.5z" />
    </svg>
  );
}

export function CalendarIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <rect x="2.5" y="3.5" width="11" height="10" rx="2" />
      <path d="M2.5 6.5h11M5.5 2.5v2M10.5 2.5v2" />
    </svg>
  );
}

export function FolderIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <path d="M2 5.5a1.5 1.5 0 011.5-1.5h2.2l1.3 1.5h4.5A1.5 1.5 0 0113 7v4.5A1.5 1.5 0 0111.5 13h-8A1.5 1.5 0 012 11.5z" />
    </svg>
  );
}

export function PlusCircleIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5.5v5M5.5 8h5" />
    </svg>
  );
}

export function GearIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="2" />
      <path d="M8 1.5v1.7M8 12.8v1.7M1.5 8h1.7M12.8 8h1.7M3.4 3.4l1.2 1.2M11.4 11.4l1.2 1.2M12.6 3.4l-1.2 1.2M4.6 11.4l-1.2 1.2" />
    </svg>
  );
}

export function SearchIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L13.5 13.5" />
    </svg>
  );
}

export function SyncIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <path d="M13 8a5 5 0 01-8.6 3.5M3 8a5 5 0 018.6-3.5" />
      <path d="M11.6 1.8v2.7H8.9M4.4 14.2v-2.7h2.7" />
    </svg>
  );
}

export function PanelIcon({ size = 15, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <rect x="2" y="3" width="12" height="10" rx="2" />
      <path d="M10 3v10" />
    </svg>
  );
}

export function TextSizeIcon({ size = 15, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <path d="M2 12.5L5 4l3 8.5M3 10h4" />
      <path d="M9.5 12.5L11.5 7l2 5.5M10.3 10.8h2.4" />
    </svg>
  );
}

export function CheckAllIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <path d="M1.8 8.4L4 10.6l4.2-4.2" />
      <path d="M7.8 10.2l.6.6 5.8-5.8" />
    </svg>
  );
}

export function GlobeIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M2.5 8h11" />
      <path d="M8 2.5c3 3.2 3 7.8 0 11M8 2.5c-3 3.2-3 7.8 0 11" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 7, className }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true" className={className}>
      <path d="M3 6l5 4 5-4" />
    </svg>
  );
}
