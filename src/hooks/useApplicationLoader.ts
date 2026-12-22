"use client";

import { useContext } from "react";

import { ApplicationLoaderContext } from "@/context/ApplicationLoader";

export const useApplicationLoader = () => {
    const { setLoading } = useContext(ApplicationLoaderContext);
    if (!setLoading) {
        throw new Error("ApplicationLoaderContext not initialized");
    }
    return {
        setLoading,
    };
};
