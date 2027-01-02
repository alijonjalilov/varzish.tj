import { Camera } from "lucide-react";
import clsx from "clsx";
import Logo from "@/components/Logo";
import type { Locale } from "@/lib/i18n/config";
import type { SceneKey } from "@/lib/closed-scenes";
import { SceneShow } from "./SceneShow";

/** The same name in three scripts, one after another (6.5 s each); the visitor's own goes first. */
function LogoTurn({ first }: { first: Locale }) {
  const all = [first, ...(["ru", "en", "tg"] as const).filter((l) => l !== first)];
  return <div data-testid="logo-turn" className="mt-10 grid h-12 place-items-center">{all.map((l, i) => <span key={l} aria-hidden={i > 0 || undefined} className="logo-turn col-start-1 row-start-1" style={{ animationDelay: `${i && (i - 3) * 6.5}s` }}><Logo locale={l} size={40} /></span>)}</div>;
}

/** The page customers see while the shop is closed. `mini`: the same page drawn inside the admin as a phone or a computer screen. */
export function ClosedView({ title, text, insta, instaLabel, scene, rotate, locale, mini }: { title: string; text: string; insta: string | null; instaLabel: string; scene: SceneKey; /** another picture every 30 seconds */ rotate: boolean; locale: Locale; mini?: "phone" | "desktop" }) {
  const button = "mt-8 flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white";
  return (
    <div className={clsx("grid place-items-center bg-sand px-6 py-10 text-center", mini ? "h-full" : "min-h-dvh")}>
      <div className={clsx("flex flex-col items-center", mini === "desktop" ? "max-w-2xl" : mini ? "max-w-md" : "max-w-md sm:max-w-2xl")}>
        <SceneShow k={scene} rotate={rotate} className={clsx("h-auto max-w-full", mini === "desktop" ? "w-[380px]" : mini ? "w-[290px]" : "w-[290px] sm:w-[380px]")} />
        <p role={mini ? undefined : "heading"} aria-level={mini ? undefined : 1} className={clsx("mt-6 max-w-full break-words text-balance font-display font-extrabold leading-tight", mini === "desktop" ? "text-5xl" : mini ? "text-[32px]" : "text-[32px] sm:text-5xl")}>{title}</p>
        {text && <p className="mt-3 max-w-md break-words text-balance text-[17px] leading-relaxed text-muted">{text}</p>}
        {insta && (mini ? <span className={button}><Camera className="size-5" />{instaLabel}</span>
          : <a href={insta} target="_blank" rel="noopener noreferrer" className={button}><Camera className="size-5" />{instaLabel}</a>)}
        <LogoTurn first={locale} />
      </div>
    </div>
  );
}
