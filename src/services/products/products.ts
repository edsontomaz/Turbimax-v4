"use server";

import { Agent, fetch } from "undici";

import type { Product, ProductOutput, ProductsResponse } from "@/types/products";

const agent = new Agent({
    connect: {
        rejectUnauthorized: false,
    },
});
/**
 * Baseado no shape de produto do DummyJSON:
 * https://dummyjson.com/docs/products
 */

export async function createProduct(product: Product) {
    const response = await fetch("https://dummyjson.com/products/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(product),
        dispatcher: agent,
    });

    const responseData = await response.json();

    return responseData as Product;
}

export async function getProducts(params: { limit?: number; skip?: number; search?: string }) {
    const endpoint = params.search?.trim()
        ? `https://dummyjson.com/products/search?q=${encodeURIComponent(params.search.trim())}&limit=${params.limit}&skip=${params.skip}`
        : `https://dummyjson.com/products?limit=${params.limit}&skip=${params.skip}`;

    const res = await fetch(endpoint, {
        dispatcher: agent,
    });
    if (!res.ok) throw new Error(`Erro HTTP: ${res.status}`);

    const json = (await res.json()) as ProductsResponse;

    return json;
}

export async function deleteProduct(id: number) {
    const response = await fetch(`https://dummyjson.com/products/${id}`, {
        method: "DELETE",
        dispatcher: agent,
    });

    const responseData = await response.json();

    return responseData;
}

export async function getProductById(id: number) {
    const response = await fetch(`https://dummyjson.com/products/${id}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        dispatcher: agent,
    });
    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    const responseData = (await response.json()) as ProductOutput;
    return responseData;
}

export async function updateProduct(product: Product) {
    const { id, ...productData } = product;
    const response = await fetch(`https://dummyjson.com/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData),
        dispatcher: agent,
    });

    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

    const responseData = await response.json();
    return responseData as Product;
}
