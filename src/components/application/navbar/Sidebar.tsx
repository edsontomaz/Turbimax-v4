"use client";

import {
    ClipboardPenIcon,
    ListCheckIcon,
    ListIndentIncreaseIcon,
    PlusCircleIcon,
    ShoppingBagIcon,
    } from "@weg-react-ui/icons";
import { Flex } from "@weg-react-ui/layout";
import {
    Sidebar as WEGSidebar,
    SidebarMainContent,
    SidebarMenuItemObject,
    SidebarProvider,
} from "@weg-react-ui/navigation";
import { useRouter } from "next/navigation";
import { FC, PropsWithChildren, useMemo } from "react";

export const Sidebar: FC<
    PropsWithChildren<{}>
> = ({ children,  }) => {
    const router = useRouter();

    const sidebarItems: SidebarMenuItemObject[] = useMemo(
        () => [
            {
                title: "Turbimax CAE",
                icon: ClipboardPenIcon,
                onClick: () => router.push("/"),
            },
        ],
        [router],
    );

    return (
        <SidebarProvider variant="solid" color="neutral" collapsible="icon">
            <WEGSidebar>
                <WEGSidebar.Content>
                    <WEGSidebar.SearchInput />
                    <WEGSidebar.MenuContent items={sidebarItems} />
                </WEGSidebar.Content>
                
            </WEGSidebar>
            <SidebarMainContent className="overflow-auto h-[calc(100vh-54px)]!">
                <Flex direction="column" padded="very">
                    {children}
                </Flex>
            </SidebarMainContent>
        </SidebarProvider>
    );
};