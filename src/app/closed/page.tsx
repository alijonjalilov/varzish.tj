import { headers } from "next/headers";
import Image from "next/image";
import { Camera } from "lucide-react";
import { getSettings } from "@/lib/queries";
import { Reopen } from "./Reopen";

export const dynamic = "force-dynamic";
const T = {
  ru: { title: "Технический перерыв", text: "Мы улучшаем сайт и скоро откроемся. Страница обновится сама.", insta: "Мы в Instagram" },
  tg: { title: "Танаффуси техникӣ", text: "Мо сайтро беҳтар мекунем ва ба зудӣ кушода мешавем. Саҳифа худаш нав мешавад.", insta: "Мо дар Instagram" },
  en: { title: "Time-out", text: "We are improving the site and will be back soon. This page will refresh by itself.", insta: "We are on Instagram" },
};
/** Shown to everybody but the staff while the owner keeps the shop closed (see src/middleware.ts). */
export default async function Closed() {
  const l = (await headers()).get("x-vz-locale"), t = T[l === "tg" || l === "en" ? l : "ru"];
  const s = await getSettings(), raw = s.socials?.instagram?.trim() ?? "", insta = /^https:\/\/(www\.)?instagram\.com\//.test(raw) ? raw : null;
  return (
    <main data-testid="closed" className="grid min-h-dvh place-items-center bg-sand px-6 py-12 text-center">
      <div className="flex max-w-md flex-col items-center">
        <div aria-hidden className="relative h-44 w-40">
          <svg viewBox="0 0 100 100" className="anim-bounce-ball absolute left-1/2 top-0 size-24 -translate-x-1/2"><circle cx="50" cy="50" r="47" fill="#F26B21" stroke="#1D1D1F" strokeWidth="3" /><path d="M50 3v94M3 50h94M17 17c17 18 17 48 0 66M83 17c-17 18-17 48 0 66" fill="none" stroke="#1D1D1F" strokeWidth="3" /></svg>
          <span className="anim-bounce-shadow absolute bottom-2 left-1/2 h-3 w-20 -translate-x-1/2 rounded-full bg-ink/25 blur-[3px]" />
        </div>
        <h1 className="mt-4 font-display text-[32px] font-extrabold leading-tight sm:text-5xl">{t.title}</h1>
        <p className="mt-3 text-balance text-[17px] leading-relaxed text-muted">{t.text}</p>
        {insta && <a href={insta} target="_blank" rel="noopener noreferrer" className="mt-8 flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 font-semibold text-white"><Camera className="size-5" />{t.insta}</a>}
        <Image src="/brand/mark.png" alt="VARZISH.TJ" width={36} height={44} className="mt-12 opacity-80" />
      </div>
      <Reopen />
    </main>
  );
}
