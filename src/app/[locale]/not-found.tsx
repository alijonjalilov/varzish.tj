import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { getDict, isLocale } from "@/lib/i18n";

export default async function NotFound() {
  const h = await headers();
  const seg = (h.get("x-invoke-path") ?? h.get("referer") ?? "").split("/").find((x) => isLocale(x));
  const locale = isLocale(seg) ? seg : "tg";
  const t = getDict(locale);
  return (
    <div className="mx-auto grid max-w-xl place-items-center px-4 py-24 text-center">
      <Image src="/brand/mark.png" alt="" width={120} height={145} className="anim-float" />
      <h1 className="mt-8 font-display text-6xl font-extrabold">404</h1>
      <p className="mt-2 font-display text-2xl font-bold">{t.common.notFound}</p>
      <p className="mt-2 text-muted">{t.common.notFoundText}</p>
      <Link href={`/${locale}`} className="mt-8 rounded-full bg-brand px-6 py-3.5 font-semibold text-white">{t.common.toHome}</Link>
    </div>
  );
}
