import "./globals.css";

import { GlobalConfigurationProvider, ResponsiveProvider } from "@weg-react-ui/core";
import { Theme } from "@weg-react-ui/core";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";

import { DialogBootstrap } from "@/components/application/DialogBootstrap";
import { ToastBootstrap } from "@/components/application/ToastBootstrap";

import ApplicationThemeConfig from "./ApplicationThemeConfig";
import Loading from "./loading";

export const metadata: Metadata = {
    title: "SteamSize",
};

const LayoutWrapper = async ({ children }: { children: React.ReactNode }) => {
    const defaultTheme = ((await cookies()).get("weg-ui-theme")?.value as Theme) || "system";

    return (
        <html lang="pt-BR" className={`font-sans ${defaultTheme}`}>
            <body className="bg-primary/10 dark:bg-background">
                <GlobalConfigurationProvider
                    color="primary"
                    size="sm"
                    flexGap="medium"
                    gridGap="medium"
                    radius="small"
                    boxShadow="none"
                >
                    <ApplicationThemeConfig theme={defaultTheme}>
                        <ResponsiveProvider>
                            <DialogBootstrap>{children}</DialogBootstrap>
                        </ResponsiveProvider>
                    </ApplicationThemeConfig>
                    <ToastBootstrap />
                </GlobalConfigurationProvider>
            </body>
        </html>
    );
};

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <Suspense fallback={<Loading />}>
            <LayoutWrapper>{children}</LayoutWrapper>
        </Suspense>
    );
}