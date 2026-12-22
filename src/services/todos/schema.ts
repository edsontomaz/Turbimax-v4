import z from "zod";

import { userSchema } from "../users/schema";

export const todoSchema = z.object({
    id: z.number().optional(),
    todo: z.string().min(1, "Todo is required"),
    completed: z.boolean(),
    userId: z.coerce.number().int().gte(1, "User ID must be >= 1"),
    user: userSchema.optional(),
});
