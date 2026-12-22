import { z } from "zod";

export const materialFormSchema = z.object({
    code: z.string().min(1, "Material code is required"),
    description: z.string().min(1, "Description is required"),
    category: z.string().min(1, "Category is required"),
    unit: z.string().min(1, "Unit is required"),
    weight: z.number(),
});

export type MaterialFormValues = z.infer<typeof materialFormSchema>;
