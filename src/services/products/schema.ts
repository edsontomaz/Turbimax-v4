import z from "zod";

export const productSchema = z.object({
    id: z.number().optional(),
    title: z.string().min(1, "Title is required"),
    description: z.string().min(1, "Description is required"),
    category: z.string().min(1, "Category is required"),
    price: z.coerce.number().multipleOf(0.01).gt(0, "Price must be >= 0"),
    discountPercentage: z.coerce.number().min(0).max(100).optional(),
    rating: z.coerce.number().min(0).max(5).optional(),
    stock: z.coerce.number().int().gt(0, "Stock must be >= 0"),
    brand: z.string().optional(),
    sku: z.string().optional(),
    weight: z.coerce.number().optional(),
    warrantyInformation: z.string().optional(),
    shippingInformation: z.string().optional(),
    availabilityStatus: z.string().optional(),
    returnPolicy: z.string().optional(),
    minimumOrderQuantity: z.coerce.number().int().gte(1).optional(),

    tags: z.array(z.string().min(1)).default([]),

    dimensions: z
        .object({
            width: z.coerce.number().min(0).optional(),
            height: z.coerce.number().min(0).optional(),
            depth: z.coerce.number().min(0).optional(),
        })
        .optional(),
    reviews: z
        .array(
            z.object({
                rating: z.coerce.number().gt(0).lte(5),
                comment: z.string().min(5),
                date: z.string().min(1),
                reviewerName: z.string().min(1),
                reviewerEmail: z.email("Invalid email"),
            }),
        )
        .default([]),
    barcode: z.string().optional(),
    qrCode: z.string().optional(),
});

export const getProductsInputSchema = z.object({
    limit: z.number(),
    skip: z.number(),
    search: z.string().optional(),
});
