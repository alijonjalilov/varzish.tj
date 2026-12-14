import ProductForm from "@/components/admin/ProductForm";
import { PageHead } from "@/components/admin/ui";
import { requirePage, can } from "@/lib/auth";
import { translationProvider } from "@/lib/translate";
import { loadRefs, emptyProduct } from "../load";

export const metadata = { title: "Добавление товара" };
export default async function NewProduct() {
  const u = await requirePage("products.create");
  const { cats, brands } = await loadRefs();
  return (<><div className="mx-auto max-w-4xl"><PageHead title="Новый товар" subtitle="Фото → название → цена → категория. Остальное — по желанию." /></div><ProductForm initial={emptyProduct()} categories={cats} brands={brands} canDelete={false} canMedia={can(u, "products.media")} translationReady={translationProvider() !== null} /></>);
}
