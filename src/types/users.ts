import type z from "zod";

import { userSchema } from "@/services/users/schema";

export type User = z.input<typeof userSchema>;

export type UserOutput = z.output<typeof userSchema>;

export type UsersResponse = {
    users: Array<UserOutput>;
    total: number;
    skip: number;
    limit: number;
};
