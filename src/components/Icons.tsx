// Small hand-drawn line icons used in place of emoji. They inherit the text colour.
type P = { size?: number; className?: string };

function Svg({ size = 18, className, children }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className ?? ""}`}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (p: P) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
    <path d="M12 17.5V21M9 21h6" />
  </Svg>
);

export const HeadphonesIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
    <rect x="3.5" y="14" width="4" height="6" rx="1.8" />
    <rect x="16.5" y="14" width="4" height="6" rx="1.8" />
  </Svg>
);

export const PhoneIcon = (p: P) => (
  <Svg {...p}>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" />
    <path d="M12 7.5v6" />
    <path d="m9.5 11.2 2.5 2.5 2.5-2.5" />
    <path d="M10.5 18.5h3" />
  </Svg>
);

export const LeafIcon = (p: P) => (
  <Svg {...p}>
    <path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z" />
    <path d="M5 19 13 11" />
  </Svg>
);

export const StopIcon = (p: P) => (
  <Svg {...p}>
    <rect x="7" y="7" width="10" height="10" rx="2.4" />
  </Svg>
);

export const WaveIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 12v0M8 8v8M12 4v16M16 8v8M20 12v0" />
  </Svg>
);

/** Pulsing dot for "listening". */
export const LiveDot = ({ size = 12 }: P) => (
  <span aria-hidden="true" className="relative inline-flex" style={{ width: size, height: size }}>
    <span className="absolute inset-0 animate-ping rounded-full bg-glow opacity-60 motion-reduce:hidden" />
    <span className="relative inline-flex rounded-full bg-glow" style={{ width: size, height: size }} />
  </span>
);

export const MoonIcon = (p: P) => (
  <Svg {...p}>
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
  </Svg>
);

export const SproutIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 21v-9" />
    <path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6Z" />
    <path d="M12 14c0-3 2.5-5 6-5 0 3-2.5 5-6 5Z" />
  </Svg>
);

export const CandleIcon = (p: P) => (
  <Svg {...p}>
    <rect x="9" y="11" width="6" height="10" rx="1.4" />
    <path d="M12 3c2 2.2 2.4 4 0 6-2.4-2-2-3.8 0-6Z" />
  </Svg>
);

export const PetalIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 3c3.5 3 5 6 5 9a5 5 0 0 1-10 0c0-3 1.5-6 5-9Z" />
    <path d="M12 21v-5" />
  </Svg>
);

const REACTION_ICONS = { moon: MoonIcon, sprout: SproutIcon, candle: CandleIcon } as const;
export function ReactionIcon({ name, size = 16 }: { name: keyof typeof REACTION_ICONS; size?: number }) {
  const I = REACTION_ICONS[name];
  return <I size={size} />;
}

export const SlidersIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Svg>
);

export const PenIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
    <path d="M14.5 6.5l3 3" />
  </Svg>
);

export const BookIcon = (p: P) => (
  <Svg {...p}>
    <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
    <path d="M5 17a3 3 0 0 1 3-3h10" />
  </Svg>
);

export const PictureIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <circle cx="9" cy="10" r="1.7" />
    <path d="M4 17l5-4.5 3.5 3L16 12l4.5 4.5" />
  </Svg>
);

export const FilmIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="3" />
    <path d="M10 9.5v5l4.5-2.5z" />
  </Svg>
);
