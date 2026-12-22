import { ProductDetailsForm } from "@/components/pages/products/Details";
import { getProductById } from "@/services/products/products";

export default async function DetailsProdutPage({ params }: { params: Promise<{ productId: string }> }) {
    const { productId } = await params;

    const productData = await getProductById(Number(productId));

    return <ProductDetailsForm productData={productData} />;
}
