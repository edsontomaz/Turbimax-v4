"use server";

import { Agent, fetch } from "undici";

import type { Todo, TodoOutput, TodosResponse } from "@/types/todos";

const agent = new Agent({
    connect: {
        rejectUnauthorized: false,
    },
});

export async function createTodo(todo: Todo) {
    const response = await fetch("https://dummyjson.com/todos/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(todo),
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    const responseData = await response.json();
    return responseData as Todo;
}

export async function getTodos(params: { limit?: number; skip?: number; search?: string }) {
    const endpoint = params.search?.trim()
        ? `https://dummyjson.com/todos/search?q=${encodeURIComponent(
              params.search.trim(),
          )}&limit=${params.limit}&skip=${params.skip}`
        : `https://dummyjson.com/todos?limit=${params.limit}&skip=${params.skip}`;

    const response = await fetch(endpoint, {
        dispatcher: agent,
    });

    if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
    }

    const responseData = (await response.json()) as TodosResponse;

    const uniqueUserIds = [...new Set(responseData.todos.map((todo) => todo.userId))];

    const users = await Promise.all(
        uniqueUserIds.map(async (id) => {
            const userResponse = await fetch(`https://dummyjson.com/users/${id}`, {
                dispatcher: agent,
            });

            if (!userResponse.ok) {
                return null;
            }

            return userResponse.json();
        }),
    );

    const usersMap = new Map(users.filter(Boolean).map((user: any) => [user.id, user]));

    const todosWithUsers = responseData.todos.map((todo) => ({
        ...todo,
        user: usersMap.get(todo.userId) ?? null,
    }));

    return {
        ...responseData,
        todos: todosWithUsers,
    };
}

export async function deleteTodo(id: number) {
    const response = await fetch(`https://dummyjson.com/todos/${id}`, {
        method: "DELETE",
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    return response.json();
}

export async function getTodoById(id: number) {
    const response = await fetch(`https://dummyjson.com/todos/${id}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    const responseData = (await response.json()) as TodoOutput;
    return responseData;
}

export async function updateTodo(todo: Todo) {
    const { id, ...todoData } = todo;
    const response = await fetch(`https://dummyjson.com/todos/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(todoData),
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    const responseData = await response.json();
    return responseData as Todo;
}
