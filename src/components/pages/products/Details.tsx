"use client";

import { Button } from "@weg-react-ui/buttons";
import { Field, Fieldset } from "@weg-react-ui/form";
import {
    BanIcon,
    DollarSignIcon,
    EditIcon,
    HomeIcon,
    InboxIcon,
    SearchIcon,
    ShoppingBagIcon,
} from "@weg-react-ui/icons";
import { Input } from "@weg-react-ui/inputs";
import { Box, Flex, Grid } from "@weg-react-ui/layout";
import { Title } from "@weg-react-ui/typography";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { PageLayout } from "@/components/application/PageLayout";
import type { Product } from "@/types/products";

export function ProductDetailsForm({ productData }: { productData: Product }) {
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setLoading(false);
    }, []);

    return (
        <PageLayout
            title="Product Details"
            subtitle="View product information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/products", icon: ShoppingBagIcon, label: "Products" },
                { url: `/products/${productData.id}/details`, icon: SearchIcon, label: "Product Details" },
            ]}
            actions={
                <>
                    <Button
                        key="btn-edit"
                        color="primary"
                        type="button"
                        onClick={() => {
                            setLoading(true);
                            router.push(`/products/${productData.id}/edit`);
                        }}
                        icon={EditIcon}
                        loading={loading}
                    >
                        Edit
                    </Button>
                    <Button
                        key="btn-cancel"
                        type="button"
                        variant="basic"
                        color="neutral"
                        onClick={() => router.push("/products")}
                        icon={BanIcon}
                    >
                        Cancel
                    </Button>
                </>
            }
        >
            <Flex className="flex-1" direction="column">
                <Flex className="flex-1 overflow-auto min-h-0" direction="column">
                    <Fieldset legend="Main Data">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, md: 4, lg: 3 }}>
                                <Field label="ID">
                                    <Input.Text disabled value={String(productData.id)} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 8, lg: 6 }}>
                                <Field label="Title">
                                    <Input.Text disabled value={productData.title} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 4, lg: 3 }}>
                                <Field label="Category">
                                    <Input.Text disabled value={productData.category} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 3 }}>
                                <Field label="Brand">
                                    <Input.Text disabled value={productData.brand} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={12}>
                                <Field label="Description">
                                    <Input.Textarea disabled rows={4} value={productData.description} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={12}>
                                <Field label="Tags">
                                    <Input.SelectCreatable
                                        disabled
                                        isMulti
                                        clearable
                                        menuIsOpen={false}
                                        components={{
                                            DropdownIndicator: () => null,
                                        }}
                                        value={productData.tags.map((item) => ({ label: item, value: item }))}
                                        placeholder="Edit to add tags."
                                        escapeClearsValue={false}
                                    />
                                </Field>
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Price and Stock">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Price">
                                    <Input.Group startElement={<DollarSignIcon className="icon-sm" />}>
                                        <Input.Number disabled value={productData.price} controls={false} />
                                    </Input.Group>
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Discount (%)">
                                    <Input.Number disabled value={productData.discountPercentage} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Stock">
                                    <Input.Number disabled value={productData.stock} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Minimum Order Quantity">
                                    <Input.Number disabled value={productData.minimumOrderQuantity} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Rating (0 to 5)">
                                    <Input.Number disabled value={productData.rating} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Weight">
                                    <Input.Number disabled value={productData.weight} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="SKU">
                                    <Input.Text disabled value={productData.sku} />
                                </Field>
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Dimensions">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Width">
                                    <Input.Number disabled value={productData.dimensions?.width} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Height">
                                    <Input.Number disabled value={productData.dimensions?.height} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Field label="Depth">
                                    <Input.Number disabled value={productData.dimensions?.depth} />
                                </Field>
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Logistics and Policies">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                                <Field label="Warranty">
                                    <Input.Text disabled value={productData.warrantyInformation} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                                <Field label="Shipping Information">
                                    <Input.Text disabled value={productData.shippingInformation} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                                <Field label="Availability Status">
                                    <Input.Text disabled value={productData.availabilityStatus} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                                <Field label="Return Policy">
                                    <Input.Text disabled value={productData.returnPolicy} />
                                </Field>
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Reviews">
                        <Flex direction="column" gap="small" padded>
                            {(!productData.reviews || productData.reviews.length === 0) && (
                                <Box className="bg-surface-2">
                                    <Flex direction="column" justify="center" alignItems="center" padded gap="tiny">
                                        <InboxIcon className="w-10 h-10 mb-1" />
                                        <Title size="sm">No reviews yet.</Title>
                                    </Flex>
                                </Box>
                            )}
                            {productData.reviews?.map((review, index) => (
                                <Box key={index} className="bg-surface-2">
                                    <Grid size={12}>
                                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                            <Field label="Rating">
                                                <Input.Number disabled value={review.rating as number} />
                                            </Field>
                                        </Grid.Cell>
                                        <Grid.Cell span={{ xs: 12, md: 8, lg: 6 }}>
                                            <Field label="Reviewer Name">
                                                <Input.Text disabled value={review.reviewerName} />
                                            </Field>
                                        </Grid.Cell>
                                        <Grid.Cell span={{ xs: 12, md: 6, lg: 3 }}>
                                            <Field label="Reviewer Email">
                                                <Input.Text disabled value={review.reviewerEmail} />
                                            </Field>
                                        </Grid.Cell>
                                        <Grid.Cell span={{ xs: 12, md: 6, lg: 3 }}>
                                            <Field label="Date (ISO)">
                                                <Input.Text disabled value={review.date} />
                                            </Field>
                                        </Grid.Cell>
                                        <Grid.Cell span={12}>
                                            <Field label="Comment">
                                                <Input.Textarea disabled rows={3} value={review.comment} />
                                            </Field>
                                        </Grid.Cell>
                                    </Grid>
                                </Box>
                            ))}
                        </Flex>
                    </Fieldset>

                    <Fieldset legend="Codes (optional)">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                                <Field label="Barcode">
                                    <Input.Text disabled value={productData.barcode} />
                                </Field>
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                                <Field label="QR Code (URL/base64)">
                                    <Input.Text disabled value={productData.qrCode} />
                                </Field>
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>
                </Flex>
            </Flex>
        </PageLayout>
    );
}
