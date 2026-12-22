import { requirePage } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { PageHead } from "@/components/admin/ui";
import { ThemePicker } from "@/components/admin/ThemePicker";

export const metadata = { title: "Дизайн сайта" };
export const dynamic = "force-dynamic";

export default async function DesignPage() {
  await requirePage("owner");
  const s = await getSettings();
  return (
    <>
      <PageHead title="Дизайн сайта" subtitle="Выберите оформление магазина. Товары, тексты и настройки не меняются — меняется только внешний вид, сразу для всех посетителей." />
      <ThemePicker current={(["court", "sport", "shop"] as const).find((x) => x === s.theme) ?? "energy"} />
    </>
  );
}
