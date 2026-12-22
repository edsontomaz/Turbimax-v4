import type z from "zod";

import { todoSchema } from "@/services/todos/schema";

export type Todo = z.infer<typeof todoSchema>;

export type TodoOutput = z.output<typeof todoSchema>;

export type TodosResponse = {
    todos: Array<TodoOutput>;
    total: number;
    skip: number;
    limit: number;
};
