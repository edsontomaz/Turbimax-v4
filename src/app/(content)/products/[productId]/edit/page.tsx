import { ProductEditForm } from "@/components/pages/products/Edit";
import { getProductById } from "@/services/products/products";

export default async function EditProdutPage({ params }: { params: Promise<{ productId: string }> }) {
    const { productId } = await params;

    const productData = await getProductById(Number(productId));

    return <ProductEditForm productData={productData} />;
}
