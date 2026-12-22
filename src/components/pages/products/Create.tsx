"use client";

import { Button } from "@weg-react-ui/buttons";
import { Message } from "@weg-react-ui/feedback";
import { Fieldset, Form, useFieldArray, useForm } from "@weg-react-ui/form";
import {
    BanIcon,
    DollarSignIcon,
    FilePlusCornerIcon,
    HomeIcon,
    InboxIcon,
    PlusCircleIcon,
    RefreshCwIcon,
    SaveIcon,
    ShoppingBagIcon,
    Trash2Icon,
} from "@weg-react-ui/icons";
import { Box, Flex, Grid } from "@weg-react-ui/layout";
import { Tooltip, useDialog, useToast } from "@weg-react-ui/overlay";
import { Text, Title } from "@weg-react-ui/typography";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { PageLayout } from "@/components/application/PageLayout";
import { SelectCreatableTags } from "@/components/products/SelectCreatableTags";
import { createProduct } from "@/services/products/products";
import { productSchema } from "@/services/products/schema";
import type { Product } from "@/types/products";

export function ProductCreateForm() {
    const [fetchError, setFetchError] = useState<{ title: string; message?: string }>();
    const [searchValue, setSearchValue] = useState("");

    const { success } = useToast();
    const { showQuestion } = useDialog();
    const router = useRouter();

    const defaultValues = useMemo<Product>(
        () => ({
            title: "",
            description: "",
            category: "",
            price: 0,
            discountPercentage: 0,
            rating: 0,
            stock: 0,
            brand: "",
            sku: "",
            weight: 0,
            warrantyInformation: "",
            shippingInformation: "",
            availabilityStatus: "",
            returnPolicy: "",
            minimumOrderQuantity: 1,
            tags: [],
            dimensions: { width: 0, height: 0, depth: 0 },
            reviews: [],
            barcode: "",
            qrCode: "",
        }),
        [],
    );

    const form = useForm({
        schema: productSchema,
        defaultValues,
        mode: "onChange",
    });

    const {
        control,
        handleSubmit,
        reset,
        setValue,
        getValues,
        formState: { errors, isSubmitting },
    } = form;

    useEffect(() => {
        reset();
    }, []);

    const reviewsArray = useFieldArray({ control, name: "reviews" });

    const handleOnResetClick = () => {
        showQuestion(
            "Are you sure you want to reset the form?",
            {
                yes: "Yes, reset",
                no: "No, keep editing",
            },
            "primary",
            (answer) => {
                if (answer) {
                    reset(defaultValues);
                }
            },
        );
    };

    const handleOnCancelClick = () => {
        showQuestion(
            "Are you sure you want to cancel creating a new product? All unsaved changes will be lost.",
            {
                yes: "Yes, cancel",
                no: "No, keep creating",
            },
            "primary",
            (answer) => {
                if (answer) {
                    setTimeout(() => {
                        router.push("/products");
                    }, 300);
                }
            },
        );
    };

    const onSubmit = async (raw: Product) => {
        try {
            const result = await createProduct(raw);

            success(`Product "${result.title}" created successfully!`, { containerId: "root" });
            setFetchError(undefined);
            router.push("/products");
        } catch (error) {
            console.error("Error creating product:", error);
            setFetchError({
                title: "Error creating product",
                message: (error as Error).message,
            });
        }
    };

    return (
        <PageLayout
            form={form}
            title="Creating a Product"
            subtitle="Fill in the form below to register a new product in the system"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/products", icon: ShoppingBagIcon, label: "Products" },
                { url: "/products/create", icon: PlusCircleIcon, label: "Creating Product" },
            ]}
            actions={
                <>
                    <Button key="btn-save" color="primary" type="submit" loading={isSubmitting} icon={SaveIcon}>
                        Save
                    </Button>
                    <Button
                        key="btn-reset"
                        type="button"
                        variant="basic"
                        color="neutral"
                        disabled={isSubmitting}
                        icon={RefreshCwIcon}
                        onClick={handleOnResetClick}
                    >
                        Reset
                    </Button>
                    <Button
                        key="btn-cancel"
                        type="button"
                        variant="basic"
                        color="neutral"
                        disabled={isSubmitting}
                        icon={BanIcon}
                        onClick={handleOnCancelClick}
                    >
                        Cancel
                    </Button>
                </>
            }
            message={
                <>
                    <Message type="info" closeable>
                        <Message.Indicator />
                        <Message.Content>
                            <Message.Title>Mock Information</Message.Title>
                            <Message.Description>
                                Adding a new product will not add it into the server. It will simulate a POST request
                                and will return the new created product with a new id
                            </Message.Description>
                        </Message.Content>
                    </Message>
                    {Object.keys(errors).length > 0 && (
                        <Message type="error">
                            <Message.Indicator />
                            <Message.Content>
                                <Message.Title>Some fields are invalid</Message.Title>
                                <Message.Description>Please check the form and try again</Message.Description>
                            </Message.Content>
                        </Message>
                    )}
                    {fetchError && (
                        <Message type="error">
                            <Message.Indicator />
                            <Message.Content>
                                <Message.Title>{fetchError.title}</Message.Title>
                                <Message.Description>{fetchError.message}</Message.Description>
                            </Message.Content>
                        </Message>
                    )}
                </>
            }
            onSubmit={handleSubmit(onSubmit)}
        >
            <Flex className="flex-1" direction="column">
                <Flex className="flex-1 overflow-auto min-h-0" direction="column">
                    <Fieldset legend="Main Data">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, md: 8, lg: 6 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="title"
                                    label="Title"
                                    required
                                    placeholder="E.g.: iPhone 15"
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 4, lg: 3 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="category"
                                    label="Category"
                                    required
                                    placeholder="E.g.: smartphones"
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 3 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="brand"
                                    label="Brand"
                                    placeholder="E.g.: Apple"
                                />
                            </Grid.Cell>

                            <Grid.Cell span={12}>
                                <Form.Field.Textarea
                                    name="description"
                                    control={control}
                                    label="Description"
                                    required
                                    rows={4}
                                    placeholder="Describe the product..."
                                />
                            </Grid.Cell>
                            <Grid.Cell span={12}>
                                <Form.Field control={control} name="tags" label="Tags">
                                    <SelectCreatableTags
                                        getValues={getValues}
                                        setValue={setValue}
                                        searchValue={searchValue}
                                        setSearchValue={setSearchValue}
                                    />
                                </Form.Field>
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Price and Stock">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number
                                    control={control}
                                    name="price"
                                    label="Price"
                                    required
                                    min={0}
                                    controls={false}
                                    startElement={<DollarSignIcon className="icon-sm" />}
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number
                                    control={control}
                                    name="discountPercentage"
                                    label="Discount (%)"
                                    min={0}
                                    max={100}
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number control={control} name="stock" label="Stock" required min={0} />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number
                                    control={control}
                                    name="minimumOrderQuantity"
                                    label="Minimum Order Quantity"
                                    min={1}
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number
                                    name="rating"
                                    control={control}
                                    label="Rating (0 to 5)"
                                    min={0}
                                    max={5}
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number control={control} name="weight" label="Weight" min={0} />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="sku"
                                    label="SKU"
                                    placeholder="E.g.: IP15-128-BLK"
                                />
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Dimensions">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number control={control} name="dimensions.width" label="Width" min={0} />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number control={control} name="dimensions.height" label="Height" min={0} />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                                <Form.Field.Number control={control} name="dimensions.depth" label="Depth" min={0} />
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset legend="Logistics and Policies">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="warrantyInformation"
                                    label="Warranty"
                                    placeholder="Ex.: 12 months warranty"
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="shippingInformation"
                                    label="Shipping Information"
                                    placeholder="Ex.: Ships in 1-2 days"
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="availabilityStatus"
                                    label="Availability Status"
                                    placeholder="Ex.: In Stock"
                                />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                                <Form.Field.Text
                                    control={control}
                                    name="returnPolicy"
                                    label="Return Policy"
                                    placeholder="Ex.: 30 days return policy"
                                />
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>

                    <Fieldset
                        className="[&>legend>label]:h-9"
                        legend={
                            <Flex align="center" gap="tiny">
                                <span>Reviews</span>

                                <Tooltip>
                                    <Tooltip.Trigger asChild>
                                        <Button
                                            size="xs"
                                            type="button"
                                            variant="ghost"
                                            radius="full"
                                            color="neutral"
                                            icon={FilePlusCornerIcon}
                                            onClick={() =>
                                                reviewsArray.append({
                                                    rating: 0,
                                                    comment: "",
                                                    date: new Date().toISOString(),
                                                    reviewerName: "",
                                                    reviewerEmail: "",
                                                })
                                            }
                                        />
                                    </Tooltip.Trigger>

                                    <Tooltip.Content>Click to add a new review</Tooltip.Content>
                                </Tooltip>
                            </Flex>
                        }
                    >
                        <Flex direction="column" gap="small" padded>
                            {reviewsArray.fields.length === 0 && (
                                <Box className="bg-surface-2">
                                    <Flex direction="column" justify="center" alignItems="center" padded gap="tiny">
                                        <InboxIcon className="w-10 h-10 mb-1" />

                                        <Title size="sm">No reviews yet.</Title>

                                        <Text size="xs">Click the button above to add one.</Text>
                                    </Flex>
                                </Box>
                            )}

                            {reviewsArray.fields.map((f, index) => (
                                <Box key={f.id} className="bg-surface-2">
                                    <Grid size={12}>
                                        <Grid.Cell
                                            span={{
                                                xs: 12,
                                                sm: 6,
                                                md: 4,
                                                lg: 3,
                                            }}
                                        >
                                            <Form.Field.Number
                                                control={control}
                                                name={`reviews.${index}.rating`}
                                                label="Rating"
                                                required
                                                min={0}
                                                max={5}
                                            />
                                        </Grid.Cell>

                                        <Grid.Cell
                                            span={{
                                                xs: 12,
                                                md: 8,
                                                lg: 6,
                                            }}
                                        >
                                            <Form.Field.Text
                                                control={control}
                                                name={`reviews.${index}.reviewerName`}
                                                label="Reviewer Name"
                                                required
                                            />
                                        </Grid.Cell>

                                        <Grid.Cell
                                            span={{
                                                xs: 12,
                                                md: 6,
                                                lg: 3,
                                            }}
                                        >
                                            <Form.Field.Text
                                                control={control}
                                                name={`reviews.${index}.reviewerEmail`}
                                                label="Reviewer Email"
                                                required
                                            />
                                        </Grid.Cell>

                                        <Grid.Cell
                                            span={{
                                                xs: 12,
                                                md: 6,
                                                lg: 3,
                                            }}
                                        >
                                            <Form.Field.Text
                                                control={control}
                                                name={`reviews.${index}.date`}
                                                label="Date (ISO)"
                                                placeholder="2026-01-31T00:00:00.000Z"
                                            />
                                        </Grid.Cell>

                                        <Grid.Cell span={12}>
                                            <Form.Field.Textarea
                                                control={control}
                                                name={`reviews.${index}.comment`}
                                                label="Comment"
                                                required
                                                rows={3}
                                            />
                                        </Grid.Cell>

                                        <Grid.Cell span={12}>
                                            <Flex justify="end">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    color="negative"
                                                    icon={Trash2Icon}
                                                    onClick={() => reviewsArray.remove(index)}
                                                >
                                                    Remove review
                                                </Button>
                                            </Flex>
                                        </Grid.Cell>
                                    </Grid>
                                </Box>
                            ))}
                        </Flex>
                    </Fieldset>

                    <Fieldset legend="Codes (optional)">
                        <Grid size={12} padded>
                            <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                                <Form.Field.Text control={control} name="barcode" label="Barcode" />
                            </Grid.Cell>

                            <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                                <Form.Field.Text control={control} name="qrCode" label="QR Code (URL/base64)" />
                            </Grid.Cell>
                        </Grid>
                    </Fieldset>
                </Flex>
            </Flex>
        </PageLayout>
    );
}
