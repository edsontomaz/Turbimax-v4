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
                title: "Simple Form",
                icon: ClipboardPenIcon,
                onClick: () => router.push("/simple-form"),
            },
            {
                title: "Products",
                icon: ShoppingBagIcon,
                subMenu: [
                    {
                        title: "List and Search All Products",
                        icon: ListIndentIncreaseIcon,
                        onClick: () => router.push("/products"),
                    },
                    {
                        title: "Create an Product",
                        icon: PlusCircleIcon,
                        onClick: () => router.push("/products/create"),
                    },
                ],
            },
            {
                title: "Todos",
                icon: ListCheckIcon,
                subMenu: [
                    {
                        title: "List and Search All Todos",
                        icon: ListIndentIncreaseIcon,
                        onClick: () => router.push("/todos"),
                    },
                    {
                        title: "Create a Todo",
                        icon: PlusCircleIcon,
                        onClick: () => router.push("/todos/create"),
                    },
                ],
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