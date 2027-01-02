import Link from "next/link";
import { headers } from "next/headers";
import { getDict, isLocale } from "@/lib/i18n";

export default async function NotFound() {
  const l = (await headers()).get("x-vz-locale") ?? "", locale = isLocale(l) ? l : "ru";
  const t = getDict(locale).common;
  const btn = "flex h-14 items-center justify-center rounded-full px-8 text-[17px] font-semibold transition active:scale-[.98]";
  return (
    <div data-plain data-testid="offside" className="flex min-h-[calc(100dvh-56px)] flex-col justify-center bg-[#FFC21A] px-6 pb-24 pt-8 text-[#111] lg:min-h-[72vh] lg:pb-14">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:max-w-5xl lg:flex-none lg:flex-row lg:items-center lg:gap-20">
        <svg viewBox="0 0 342 300" role="img" aria-label="404" className="my-auto w-full max-w-[342px] lg:my-0 lg:max-w-[480px]">
          <g className="anim-flag" style={{ transformOrigin: "124px 230px" }}>
            <path d="M124 230 150 22" stroke="#111" strokeWidth="9" strokeLinecap="round" />
            <g transform="translate(152 20) rotate(8)"><rect x="-3" y="-3" width="171" height="138" fill="#111" />{Array.from({ length: 20 }, (_, i) => <rect key={i} x={(i % 5) * 33} y={Math.floor(i / 5) * 33} width="33" height="33" fill={((i % 5) + Math.floor(i / 5)) % 2 ? "#FFC21A" : "#D42700"} />)}</g>
          </g>
          <text x="0" y="292" className="font-display" fontWeight="900" fontSize="158" letterSpacing="-8" fill="#111">404</text>
        </svg>
        <div className="flex flex-col lg:max-w-sm">
          <h1 className="mt-6 font-display text-[40px] font-extrabold leading-none lg:mt-0 lg:text-6xl">{t.notFound}</h1>
          <p className="mt-3 text-[17px] leading-relaxed lg:text-xl">{t.notFoundText}</p>
          <div className="mt-10 flex flex-col gap-2.5">
            <Link href={`/${locale}/catalog`} className={`${btn} bg-[#111] text-white`}>{t.toGoods}</Link>
            <Link href={`/${locale}`} className={`${btn} border-2 border-[#111]`}>{t.toHome}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
