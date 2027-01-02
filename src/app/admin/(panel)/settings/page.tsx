import { requirePage } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { PageHead } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/editors";

export const metadata = { title: "Настройки магазина" };
type L3 = { tg: string; ru: string; en: string };
export default async function Settings() {
  await requirePage("owner");
  const s = await getSettings();
  const l3 = (v: unknown): L3 => ({ tg: "", ru: "", en: "", ...(v as Partial<L3>) });
  return (<><PageHead title="Настройки магазина" subtitle="Контакты, соцсети, тексты информационных страниц и SEO. Доступно только владельцу." />
    <SettingsForm initial={{ storeName: s.storeName ?? "VARZISH.TJ", showPhones: !!s.showPhones, mapPoint: s.mapPoint ?? "", phone: s.phone ?? "", phone2: s.phone2 ?? "", email: s.email ?? "",
      workingHours: l3(s.workingHours), address: l3(s.address), about: l3(s.about), deliveryInfo: l3(s.deliveryInfo), privacy: l3(s.privacy), terms: l3(s.terms), returns: l3(s.returns), seller: l3(s.seller), seoTitle: l3(s.seoTitle), seoDescription: l3(s.seoDescription),
      socials: { instagram: "", telegram: "", whatsapp: "", facebook: "", tiktok: "", ...(s.socials ?? {}) } }} /></>);
}
