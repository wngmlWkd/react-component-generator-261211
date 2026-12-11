import type { ReactNode } from 'react';

const shapes = {
  code: <><path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18" /></>,
  sparkles: <><path d="M10 2l1.8 5.2L17 9l-5.2 1.8L10 16l-1.8-5.2L3 9l5.2-1.8L10 2ZM18 13v6m-3-3h6" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" /></>,
  sliders: <><path d="M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10" /><circle cx="11" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="8" cy="18" r="2" /></>,
  chart: <><path d="M4 4v16h16M8 16v-4m5 4V8m5 8v-6" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-8 12a2 2 0 0 0 4 0" /></>,
  filter: <path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z" />,
  checklist: <><path d="m3 6 2 2 3-4m-5 9 2 2 3-4m-5 9 2 2 3-4m4-12h9m-9 7h9m-9 7h9" /></>,
  cards: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18m-14 5h3" /></>,
  panel: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M13 4v16m3-11h2m-2 4h2" /></>,
  eye: <><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
  eyeOff: <><path d="m3 3 18 18M10.5 6.1 12 6c6 0 10 6 10 6a15 15 0 0 1-3 3.1M6.4 7.7A16 16 0 0 0 2 12s4 6 10 6c1.2 0 2.3-.2 3.3-.6" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13m-8 4v5m4-5v5" /></>,
  refresh: <><path d="M20 11a8 8 0 1 0-2 6m2-11v5h-5" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof shapes;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={className ? `icon ${className}` : 'icon'} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false">
      {shapes[name]}
    </svg>
  );
}
