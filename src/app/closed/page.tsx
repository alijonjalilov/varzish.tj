import { cookies, headers } from "next/headers";
import { getSettings } from "@/lib/queries";
import { closedText } from "@/lib/closed-texts";
import { sceneKey } from "@/lib/closed-scenes";
import { instagramLink } from "@/lib/links";
import { GuestBar } from "@/components/GuestBar";
import { ClosedView } from "./ClosedView";
import { Reopen } from "./Reopen";

export const dynamic = "force-dynamic";
const INSTA = { ru: "Мы в Instagram", tg: "Мо дар Instagram", en: "We are on Instagram" };
/** Shown to everybody but the staff while the owner keeps the shop closed (see src/middleware.ts). */
export default async function Closed() {
  const h = (await headers()).get("x-vz-locale"), l = h === "tg" || h === "en" ? h : "ru", jar = await cookies();
  const s = await getSettings(), t = closedText(s.closedMsg);
  return (
    <main data-testid="closed">
      <ClosedView title={t.title[l]} text={t.text[l]} insta={instagramLink(s.socials)} instaLabel={INSTA[l]} scene={sceneKey(s.closedScene)} rotate={s.closedRotate} locale={l} />
      {jar.has("vz_admin") && jar.has("vz_guest") && <GuestBar closed />}
      <Reopen />
    </main>
  );
}
