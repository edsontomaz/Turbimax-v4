import type { Dispatch, SetStateAction } from "react";
import type { UseFormGetValues, UseFormSetValue } from "react-hook-form";
import type z from "zod";

import { productSchema } from "@/services/products/schema";

export type Product = z.infer<typeof productSchema>;

export type ProductOutput = z.output<typeof productSchema>;

export type ProductsResponse = {
    products: Array<ProductOutput>;
    total: number;
    skip: number;
    limit: number;
};

export type SelectCreatableTagsProps = {
    searchValue?: string;
    setSearchValue?: Dispatch<SetStateAction<string>>;
    setValue: UseFormSetValue<Product>;
    getValues: UseFormGetValues<Product>;
    disabled?: boolean;
};
