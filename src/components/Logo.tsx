import Image from "next/image";
import type { Locale } from "@/lib/i18n/config";

/** Wordmarks: Varzish.tj (en), Варзиш.тҷ (tg), Варзиш.тч (ru). All drawn at one scale. */
const LOGOS = {
  en: { w: 728, h: 200 },
  tg: { w: 990, h: 139 },
  ru: { w: 979, h: 135 },
} as const;

/** `size` = height in px of the English logo; Cyrillic logos are scaled identically so letters match. */
export default function Logo({ locale, white, size = 36, className, priority }: { locale: Locale; white?: boolean; size?: number; className?: string; priority?: boolean }) {
  const l = LOGOS[locale];
  const height = Math.round((size * l.h) / 200);
  const width = Math.round((height * l.w) / l.h);
  return (
    <Image src={`/brand/logo-${locale}${white ? "-white" : ""}.png`} alt={locale === "en" ? "Varzish.tj" : locale === "tg" ? "Варзиш.тҷ" : "Варзиш.тч"}
      width={width} height={height} priority={priority} className={className} style={{ width, height }} />
  );
}
