"use client";

import { useDialog } from "@weg-react-ui/overlay";
import type { FC, PropsWithChildren } from "react";
import { useEffect } from "react";

export const DialogBootstrap: FC<PropsWithChildren> = ({ children }) => {
    const { createInstance } = useDialog();

    useEffect(() => {
        createInstance({ animate: "slide-top" });
    }, []);

    return children;
};
