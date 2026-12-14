import { requirePage } from "@/lib/auth";
import { getDelivery } from "@/lib/queries";
import { PageHead } from "@/components/admin/ui";
import { DeliveryForm } from "@/components/admin/editors";

export const metadata = { title: "Доставка" };
type L3 = { tg: string; ru: string; en: string };
export default async function Delivery() {
  await requirePage("delivery.manage");
  const d = await getDelivery();
  const l3 = (v: unknown): L3 => ({ tg: "", ru: "", en: "", ...(v as Partial<L3>) });
  return (<><PageHead title="Доставка" subtitle="Стоимость доставки по Душанбе фиксированная; для регионов и крупногабаритных товаров — устанавливается в каждом заказе." />
    <DeliveryForm initial={{ dushanbeFee: d.dushanbeFee, oversizedFromFee: d.oversizedFromFee, dushanbeEnabled: d.dushanbeEnabled, regionsEnabled: d.regionsEnabled, pickupEnabled: d.pickupEnabled, pickupAddress: l3(d.pickupAddress), pickupHours: l3(d.pickupHours) }} /></>);
}
