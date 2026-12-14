import ProductForm from "@/components/admin/ProductForm";
import { PageHead } from "@/components/admin/ui";
import { requirePage, can } from "@/lib/auth";
import { loadRefs, emptyProduct } from "../load";

export const metadata = { title: "Добавление товара" };
export default async function NewProduct() {
  const u = await requirePage("products.create");
  const { cats, brands } = await loadRefs();
  return (<><PageHead title="Добавление товара" subtitle="Заполните название — система подскажет категорию и характеристики." /><ProductForm initial={emptyProduct()} categories={cats} brands={brands} canDelete={false} canMedia={can(u, "products.media")} /></>);
}
