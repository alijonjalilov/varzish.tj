"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const T = {
  ru: ["Фол!", "Что-то сломалось на нашей стороне. Попробуйте ещё раз.", "Попробовать ещё раз", "На главную"],
  tg: ["Фол!", "Аз ҷониби мо чизе вайрон шуд. Бори дигар кӯшиш кунед.", "Бори дигар", "Ба саҳифаи асосӣ"],
  en: ["Foul!", "Something broke on our side. Please try again.", "Try again", "Back to home"],
};
/** A page failed to load: same yellow as the 404 page, with a way to go on. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const l = usePathname().split("/")[1] as keyof typeof T, [title, text, again, home] = T[l] ?? T.ru;
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div data-plain className="grid min-h-[calc(100dvh-56px)] place-items-center bg-[#FFC21A] px-6 pb-24 pt-10 text-[#111]">
      <div className="w-full max-w-md">
        <div aria-hidden className="h-36 w-24 rotate-12 rounded-xl border-4 border-[#111] bg-[#D42700]" />
        <h1 className="mt-10 font-display text-5xl font-extrabold">{title}</h1><p className="mt-3 text-[17px] leading-relaxed">{text}</p>
        <div className="mt-10 flex flex-col gap-2.5"><button type="button" onClick={reset} className="h-14 rounded-full bg-[#111] text-[17px] font-semibold text-white">{again}</button><Link href={`/${T[l] ? l : "ru"}`} className="grid h-14 place-items-center rounded-full border-2 border-[#111] text-[17px] font-semibold">{home}</Link></div>
      </div>
    </div>
  );
}
