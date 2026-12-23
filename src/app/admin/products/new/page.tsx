import { ProductForm } from "@/components/admin/ProductForm";
import { getCategories } from "@/lib/products";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "New product" };

export default async function NewProduct() {
  await requireAdmin("content");
  return (<><h1>New product</h1><ProductForm categories={await getCategories()} /></>);
}
