import Image from "next/image";
import { Camera } from "lucide-react";
import clsx from "clsx";

/** The page customers see while the shop is closed. `mini`: the same page drawn inside the admin as a phone screen. */
export function ClosedView({ title, text, insta, instaLabel, mini }: { title: string; text: string; insta: string | null; instaLabel: string; mini?: boolean }) {
  return (
    <div className={clsx("grid place-items-center bg-sand px-6 py-12 text-center", mini ? "h-full" : "min-h-dvh")}>
      <div className="flex max-w-md flex-col items-center">
        <div aria-hidden className="relative h-44 w-40">
          <svg viewBox="0 0 100 100" className="anim-bounce-ball absolute left-1/2 top-0 size-24 -translate-x-1/2"><circle cx="50" cy="50" r="47" fill="#F26B21" stroke="#1D1D1F" strokeWidth="3" /><path d="M50 3v94M3 50h94M17 17c17 18 17 48 0 66M83 17c-17 18-17 48 0 66" fill="none" stroke="#1D1D1F" strokeWidth="3" /></svg>
          <span className="anim-bounce-shadow absolute bottom-2 left-1/2 h-3 w-20 -translate-x-1/2 rounded-full bg-ink/25 blur-[3px]" />
        </div>
        <p role={mini ? undefined : "heading"} aria-level={mini ? undefined : 1} className={clsx("mt-4 max-w-full break-words text-balance font-display text-[32px] font-extrabold leading-tight", !mini && "sm:text-5xl")}>{title}</p>
        {text && <p className="mt-3 max-w-full break-words text-balance text-[17px] leading-relaxed text-muted">{text}</p>}
        {insta && (mini ? <span className="mt-8 flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white"><Camera className="size-5" />{instaLabel}</span>
          : <a href={insta} target="_blank" rel="noopener noreferrer" className="mt-8 flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white"><Camera className="size-5" />{instaLabel}</a>)}
        <Image src="/brand/mark.png" alt="VARZISH.TJ" width={36} height={44} className="mt-12 opacity-80" />
      </div>
    </div>
  );
}
