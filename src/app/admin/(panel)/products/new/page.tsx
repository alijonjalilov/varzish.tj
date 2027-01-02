import ProductForm from "@/components/admin/ProductForm";
import { PageHead } from "@/components/admin/ui";
import { Back } from "@/components/admin/Back";
import { requirePage, can } from "@/lib/auth";
import { loadRefs, emptyProduct } from "../load";

export const metadata = { title: "Добавление товара" };
export default async function NewProduct() {
  const u = await requirePage("products.create");
  const { cats, brands } = await loadRefs();
  return (<><div className="mx-auto max-w-4xl"><PageHead back={<Back home="/admin/products" />} title="Новый товар" subtitle="Фото → название → цена → категория. Остальное — по желанию." /></div><ProductForm initial={emptyProduct()} categories={cats} brands={brands} canDelete={false} canMedia={can(u, "products.media")} /></>);
}
