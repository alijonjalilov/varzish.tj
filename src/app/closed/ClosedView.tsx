import { Camera } from "lucide-react";
import clsx from "clsx";
import Logo from "@/components/Logo";
import type { Locale } from "@/lib/i18n/config";
import type { SceneKey } from "@/lib/closed-scenes";
import { Scene } from "./Scene";

/** The page customers see while the shop is closed. `mini`: the same page drawn inside the admin as a phone or a computer screen. */
export function ClosedView({ title, text, insta, instaLabel, scene, locale, mini }: { title: string; text: string; insta: string | null; instaLabel: string; scene: SceneKey; locale: Locale; mini?: "phone" | "desktop" }) {
  const button = "mt-8 flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white";
  return (
    <div className={clsx("grid place-items-center bg-sand px-6 py-10 text-center", mini ? "h-full" : "min-h-dvh")}>
      <div className={clsx("flex flex-col items-center", mini === "desktop" ? "max-w-2xl" : mini ? "max-w-md" : "max-w-md sm:max-w-2xl")}>
        <Scene k={scene} className={clsx("h-auto max-w-full", mini === "desktop" ? "w-[380px]" : mini ? "w-[290px]" : "w-[290px] sm:w-[380px]")} />
        <p role={mini ? undefined : "heading"} aria-level={mini ? undefined : 1} className={clsx("mt-6 max-w-full break-words text-balance font-display font-extrabold leading-tight", mini === "desktop" ? "text-5xl" : mini ? "text-[32px]" : "text-[32px] sm:text-5xl")}>{title}</p>
        {text && <p className="mt-3 max-w-md break-words text-balance text-[17px] leading-relaxed text-muted">{text}</p>}
        {insta && (mini ? <span className={button}><Camera className="size-5" />{instaLabel}</span>
          : <a href={insta} target="_blank" rel="noopener noreferrer" className={button}><Camera className="size-5" />{instaLabel}</a>)}
        <Logo locale={locale} size={40} className="mt-10" />
      </div>
    </div>
  );
}
