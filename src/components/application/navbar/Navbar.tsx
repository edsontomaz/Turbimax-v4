"use client";
import { PropsWithChildren } from "react";

import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export const Navbar = ({
    children,
    }: PropsWithChildren<{
    }>) => {
    return (
        <>
            <header>
                <Topbar  />
            </header>
            <Sidebar >
                {children}
            </Sidebar>
        </>
    );
};
