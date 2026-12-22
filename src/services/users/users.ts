"use server";

import { Agent, fetch } from "undici";

import type { UserOutput } from "@/types/users";
import { UsersResponse } from "@/types/users";

const agent = new Agent({
    connect: {
        rejectUnauthorized: false,
    },
});

export async function getUser(params: { limit?: number; skip?: number; search?: string }) {
    const endpoint = params.search?.trim()
        ? `https://dummyjson.com/users/search?q=${encodeURIComponent(params.search.trim())}&limit=${params.limit}&skip=${params.skip}`
        : `https://dummyjson.com/users?limit=${params.limit}&skip=${params.skip}`;

    const response = await fetch(endpoint, {
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
    const responseData = (await response.json()) as UsersResponse;
    return responseData;
}

export async function getUserById(id: number) {
    const response = await fetch(`https://dummyjson.com/users/${id}`, {
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    return (await response.json()) as UserOutput;
}
