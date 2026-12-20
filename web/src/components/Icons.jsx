// Inline SVG icons: outline style, 1.5px stroke to sit beside regular text
// (per ui-skills "match icon stroke weight"). All inherit currentColor.
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };

export function PawLogo({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <ellipse cx="7" cy="7.6" rx="2.1" ry="2.7" />
      <ellipse cx="12" cy="6" rx="2.1" ry="2.9" />
      <ellipse cx="17" cy="7.6" rx="2.1" ry="2.7" />
      <ellipse cx="19.6" cy="12.2" rx="1.9" ry="2.4" />
      <ellipse cx="4.4" cy="12.2" rx="1.9" ry="2.4" />
      <path d="M12 11c3.2 0 5.6 2.3 5.6 5 0 2-1.5 3.4-3.4 3.4-1 0-1.6-.3-2.2-.3s-1.2.3-2.2.3c-1.9 0-3.4-1.4-3.4-3.4 0-2.7 2.4-5 5.6-5z" />
    </svg>
  );
}

const I = ({ size = 16, children, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...base} {...rest}>{children}</svg>
);

export const SearchIcon = (p) => <I {...p}><circle cx="11" cy="11" r="6" /><path d="m20 20-3.8-3.8" /></I>;
export const PlusIcon = (p) => <I {...p}><path d="M12 5v14M5 12h14" /></I>;
export const SendIcon = (p) => <I {...p}><path d="M4 12h13" /><path d="m12 6 6 6-6 6" transform="translate(0 0)" /></I>;
export const DotsIcon = (p) => <I {...p}><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" /></I>;
export const ClearIcon = (p) => <I {...p}><path d="M4 6h16M9 6V4h6v2M6 6l1.2 13.2A2 2 0 0 0 9.2 21h5.6a2 2 0 0 0 2-1.8L18 6" /><path d="M10 11v6M14 11v6" /></I>;
export const DownloadIcon = (p) => <I {...p}><path d="M12 4v11" /><path d="m7 11 5 5 5-5" /><path d="M5 20h14" /></I>;
export const GearIcon = (p) => <I {...p}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5" /></I>;
export const CloseIcon = (p) => <I {...p}><path d="M6 6l12 12M18 6 6 18" /></I>;
export const ChevronDown = (p) => <I size={13} {...p}><path d="m6 9 6 6 6-6" /></I>;
export const PinIcon = (p) => <I size={12} {...p}><path d="M9 3h6l-1 6 3.5 3H6.5L10 9z" /><path d="M12 12v8" /></I>;
export const TerminalIcon = (p) => <I size={14} {...p}><path d="m5 8 4 4-4 4" /><path d="M12 17h7" /></I>;
export const HelpIcon = (p) => <I size={14} {...p}><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.4A2.6 2.6 0 0 1 12 7.8c1.4 0 2.5 1 2.5 2.2 0 1.6-2.5 2-2.5 3.6" /><circle cx="12" cy="16.8" r="0.4" fill="currentColor" stroke="none" /></I>;

export const MenuIcon = (p) => <I {...p}><path d="M4 7h16M4 12h16M4 17h16" /></I>;
export const PencilIcon = (p) => <I {...p}><path d="m15 5 4 4L8 20l-5 1 1-5z" /><path d="m13 7 4 4" /></I>;
export const ArrowUpIcon = (p) => <I {...p}><path d="M12 19V5" /><path d="m6 11 6-6 6 6" /></I>;
