"use client";

import { Skeleton } from "@weg-react-ui/feedback";
import { EditIcon, HomeIcon, ShoppingBagIcon } from "@weg-react-ui/icons";
import { useParams } from "next/navigation";

import { PageLayout } from "@/components/application/PageLayout";

import { ProductSkeleton } from "./ProductSkeleton";

export const ProductEditSkeleton = () => {
    const { productId } = useParams();
    return (
        <PageLayout
            title="Editing Product"
            subtitle="Update product information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/products", icon: ShoppingBagIcon, label: "Products" },
                { url: `/products/${productId}/edit`, icon: EditIcon, label: "Editing Product" },
            ]}
            actions={
                <>
                    <Skeleton.Rectangle className="w-24" />
                    <Skeleton.Rectangle className="w-24" />
                    <Skeleton.Rectangle className="w-24" />
                </>
            }
        >
            <ProductSkeleton />
        </PageLayout>
    );
};
