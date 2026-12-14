import { notFound } from "next/navigation";
import ProductForm from "@/components/admin/ProductForm";
import { PageHead } from "@/components/admin/ui";
import { requirePage, can } from "@/lib/auth";
import { translationProvider } from "@/lib/translate";
import { loadRefs, loadProduct } from "../load";

export const metadata = { title: "Редактирование товара" };
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("products.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [p, { cats, brands }] = await Promise.all([loadProduct(id), loadRefs()]);
  if (!p) notFound();
  return (<><div className="mx-auto max-w-4xl"><PageHead title={p.name.ru || "Товар"} subtitle={`ID ${p.id}${p.sku ? ` · Артикул ${p.sku}` : ""}${!can(u, "products.edit") ? " · только просмотр" : ""}`} /></div><ProductForm initial={p} categories={cats} brands={brands} canDelete={can(u, "products.delete")} canMedia={can(u, "products.media")} translationReady={translationProvider() !== null} /></>);
}
