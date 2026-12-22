"use client";

import { Button } from "@weg-react-ui/buttons";
import { Message } from "@weg-react-ui/feedback";
import { EditIcon, HomeIcon, PlusCircleIcon, SearchIcon, ShoppingBagIcon, Trash2Icon } from "@weg-react-ui/icons";
import { Tooltip, useDialog } from "@weg-react-ui/overlay";
import type { ColDef } from "ag-grid-community";
import type { CustomCellRendererProps } from "ag-grid-react";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { useMemo, useState } from "react";

import { DataTable } from "@/components/application/data-table/DataTable";
import { PageLayout } from "@/components/application/PageLayout";
import { useApplicationLoader } from "@/hooks/useApplicationLoader";
import { deleteProduct, getProducts } from "@/services/products/products";
import type { DataTableProps, Product } from "@/types";

export function List() {
    const [error, setError] = useState<string | null>(null);

    const router = useRouter();
    const { showQuestion, showSuccess } = useDialog();
    const { setLoading } = useApplicationLoader();

    const fetchProducts: DataTableProps<Product>["onFetchData"] = async ({ nextPage, limit, globalFilter }) => {
        const skip = (nextPage - 1) * limit;

        const result = await getProducts({
            limit,
            skip,
            search: globalFilter,
        });

        return {
            data: result.products,
            total: result.total,
        };
    };

    const handleOnFetchDataError = (fetchError: Error) => {
        setError(fetchError.message);
    };

    const handleOnNewProductClick = () => {
        router.push("/products/create");
    };

    const handleOnDetailProductClick = (event: MouseEvent<HTMLButtonElement>) => {
        const { productId } = event.currentTarget.dataset;

        if (productId) {
            router.push(`/products/${productId}/details`);
        }
    };

    const handleOnEditProductClick = (event: MouseEvent<HTMLButtonElement>) => {
        const { productId } = event.currentTarget.dataset;

        if (productId) {
            router.push(`/products/${productId}/edit`);
        }
    };

    const handleOnDeleteProductClick = (event: MouseEvent<HTMLButtonElement>) => {
        const { productId } = event.currentTarget.dataset;

        if (productId) {
            showQuestion(
                "Are you sure you want to delete this product?",
                {
                    yes: "Yes",
                    no: "No",
                },
                "primary",
                async (answer) => {
                    if (answer) {
                        setLoading(true);

                        try {
                            await deleteProduct(Number(productId));

                            showSuccess("Product deleted successfully");
                            setError(null);
                        } catch (deleteError) {
                            setError(
                                deleteError instanceof Error
                                    ? deleteError.message
                                    : "An error occurred while deleting the product",
                            );
                        } finally {
                            setLoading(false);
                        }
                    }
                },
            );
        }
    };

    const columns = useMemo<Array<ColDef<Product>>>(
        () => [
            {
                headerName: "Actions",
                headerClass: "*:*:*:justify-center",
                sortable: false,
                filter: false,
                resizable: false,
                maxWidth: 140,
                cellRenderer: (params: CustomCellRendererProps<Product>) => (
                    <>
                        <Tooltip>
                            <Tooltip.Trigger asChild>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    radius="full"
                                    icon={SearchIcon}
                                    tabIndex={-1}
                                    data-product-id={params.data?.id}
                                    onClick={handleOnDetailProductClick}
                                />
                            </Tooltip.Trigger>
                            <Tooltip.Content align="start" alignOffset={-50}>
                                Click to view full data of <strong>{params.data?.title}</strong>
                            </Tooltip.Content>
                        </Tooltip>
                        <Tooltip>
                            <Tooltip.Trigger asChild>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    radius="full"
                                    icon={EditIcon}
                                    tabIndex={-1}
                                    data-product-id={params.data?.id}
                                    onClick={handleOnEditProductClick}
                                />
                            </Tooltip.Trigger>
                            <Tooltip.Content align="start" alignOffset={-50}>
                                Click to edit <strong>{params.data?.title}</strong>
                            </Tooltip.Content>
                        </Tooltip>
                        <Tooltip>
                            <Tooltip.Trigger asChild>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    radius="full"
                                    icon={Trash2Icon}
                                    tabIndex={-1}
                                    color="negative"
                                    data-product-id={params.data?.id}
                                    onClick={handleOnDeleteProductClick}
                                />
                            </Tooltip.Trigger>
                            <Tooltip.Content align="start" alignOffset={-50}>
                                Click to delete <strong>{params.data?.title}</strong>
                            </Tooltip.Content>
                        </Tooltip>
                    </>
                ),
            },
            { field: "title", headerName: "Title", sortable: false },
            { field: "brand", headerName: "Brand", sortable: false },
            { field: "category", headerName: "Category", sortable: false },
            { field: "price", headerName: "Price", sortable: false },
            { field: "stock", headerName: "Stock", sortable: false },
            { field: "rating", headerName: "Rating", sortable: false },
        ],
        [],
    );

    return (
        <PageLayout
            title="List of Products"
            subtitle="View and manage all products registered in the system"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/products", icon: ShoppingBagIcon, label: "Products" },
            ]}
            icon={ShoppingBagIcon}
            message={
                error ? (
                    <Message type="error">
                        <Message.Content>{error}</Message.Content>
                    </Message>
                ) : null
            }
        >
            <DataTable
                actions={[
                    <Button key="btn-new-product" icon={PlusCircleIcon} onClick={handleOnNewProductClick}>
                        New Product
                    </Button>,
                ]}
                columns={columns}
                onFetchData={fetchProducts}
                onFetchDataError={handleOnFetchDataError}
            />
        </PageLayout>
    );
}
