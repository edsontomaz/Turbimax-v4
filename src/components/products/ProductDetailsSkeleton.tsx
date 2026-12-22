"use client";

import { Skeleton } from "@weg-react-ui/feedback";
import { HomeIcon, SearchIcon, ShoppingBagIcon } from "@weg-react-ui/icons";
import { useParams } from "next/navigation";

import { PageLayout } from "@/components/application/PageLayout";

import { ProductSkeleton } from "./ProductSkeleton";

export const ProductDetailsSkeleton = () => {
    const { productId } = useParams();

    return (
        <PageLayout
            title="Product Details"
            subtitle="View product information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/products", icon: ShoppingBagIcon, label: "Products" },
                { url: `/products/${productId}/details`, icon: SearchIcon, label: "Product Details" },
            ]}
            actions={
                <>
                    <Skeleton.Rectangle className="w-24" />
                    <Skeleton.Rectangle className="w-24" />
                </>
            }
        >
            <ProductSkeleton />
        </PageLayout>
    );
};
