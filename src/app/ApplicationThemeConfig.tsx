"use server";

import { type Theme, ThemeProvider } from "@weg-react-ui/core";
import { type PropsWithChildren } from "react";

export default async function ApplicationThemeConfig({ theme, children }: PropsWithChildren<{ theme: Theme }>) {
    return <ThemeProvider defaultTheme={theme}>{children}</ThemeProvider>;
}
