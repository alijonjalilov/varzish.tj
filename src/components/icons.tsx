import {
  WavesLadder, Dumbbell, Volleyball, Feather, Bike, Footprints, Tent, Snowflake, Flower2, Shirt, Baby, Fence, Waves,
  LayoutGrid, MousePointerClick, Truck, Wallet, ShieldCheck, Sparkles, Award, Gift, Phone, Clock, type LucideProps,
} from "lucide-react";

type P = { className?: string; strokeWidth?: number };
const svg = (children: React.ReactNode) => function Icon({ className, strokeWidth = 1.8 }: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
};

const Basketball = svg(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3v18" /><path d="M5.6 5.6c2.6 2.2 2.6 10.6 0 12.8M18.4 5.6c-2.6 2.2-2.6 10.6 0 12.8" /></>);
const TennisBall = svg(<><circle cx="12" cy="12" r="9" /><path d="M5.2 6.2a9 9 0 0 1 0 11.6M18.8 6.2a9 9 0 0 0 0 11.6" /></>);
const BoxingGlove = svg(<><path d="M7 14V8.5A4.5 4.5 0 0 1 11.5 4H14a5 5 0 0 1 5 5v3a5 5 0 0 1-5 5H9" /><path d="M7 14a3 3 0 0 0 0-6" /><path d="M8 17h8v3H8z" /><path d="M12 9h3" /></>);
const Paddle = svg(<><circle cx="10" cy="10" r="6" /><path d="m14.2 14.2 5.3 5.3" /><circle cx="18" cy="6" r="1.6" /></>);
const Billiard = svg(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="11" r="3.6" /><path d="M11 9.6h1.4a1 1 0 0 1 0 1.4H11.4a1 1 0 0 0 0 1.4H13" /></>);
const SoccerBall = svg(<><circle cx="12" cy="12" r="9" /><path d="m12 7.5 3.2 2.3-1.2 3.7h-4l-1.2-3.7z" /><path d="M12 3v4.5M15.2 9.8l4.4-1.6M14 13.5l2.6 3.7M10 13.5l-2.6 3.7M8.8 9.8 4.4 8.2" /></>);
const Running = svg(<><circle cx="14" cy="4.5" r="1.8" /><path d="m7 21 3-6 3 2 1 5" /><path d="M6 11l3-3 4 1 3 3 3 1" /><path d="m10 15 3-6" /></>);

const SPORT: Record<string, (p: P) => React.ReactNode> = {
  football: SoccerBall,
  basketball: Basketball, tennis: TennisBall, boxing: BoxingGlove, tabletennis: Paddle, billiards: Billiard, running: Running,
  swimming: (p) => <WavesLadder {...(p as LucideProps)} />,
  fitness: (p) => <Dumbbell {...(p as LucideProps)} />,
  volleyball: (p) => <Volleyball {...(p as LucideProps)} />,
  badminton: (p) => <Feather {...(p as LucideProps)} />,
  cycling: (p) => <Bike {...(p as LucideProps)} />,
  hiking: (p) => <Tent {...(p as LucideProps)} />,
  winter: (p) => <Snowflake {...(p as LucideProps)} />,
  yoga: (p) => <Flower2 {...(p as LucideProps)} />,
  apparel: (p) => <Shirt {...(p as LucideProps)} />,
  kids: (p) => <Baby {...(p as LucideProps)} />,
  playground: (p) => <Fence {...(p as LucideProps)} />,
  pool: (p) => <Waves {...(p as LucideProps)} />,
  dumbbell: (p) => <Dumbbell {...(p as LucideProps)} />,
  footprints: (p) => <Footprints {...(p as LucideProps)} />,
};
export const SPORT_ICON_KEYS = Object.keys(SPORT);

export function SportIcon({ name, ...p }: P & { name: string }) {
  const I = SPORT[name] ?? SPORT.dumbbell;
  return <>{I(p)}</>;
}

const ADV: Record<string, React.ComponentType<LucideProps>> = {
  grid: LayoutGrid, click: MousePointerClick, truck: Truck, wallet: Wallet, shield: ShieldCheck, sparkles: Sparkles,
  award: Award, gift: Gift, phone: Phone, clock: Clock,
};
export const ADV_ICON_KEYS = Object.keys(ADV);
export function AdvIcon({ name, className }: { name: string; className?: string }) {
  const I = ADV[name] ?? Sparkles;
  return <I className={className} strokeWidth={1.7} />;
}

/* Social brand glyphs (simple, monochrome) */
export const Social = {
  instagram: svg(<><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></>),
  telegram: svg(<path d="M21 4 3 11l6 2 2 6 3-4 5 4 2-15ZM9 13l9-6" />),
  whatsapp: svg(<><path d="M4 20l1.3-4A8 8 0 1 1 8 19z" /><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.4-2.1-1.5-2.5-2.5l1-1-1-2z" /></>),
  facebook: svg(<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" />),
  tiktok: svg(<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.8 2.4 4.6 5 5" />),
};
