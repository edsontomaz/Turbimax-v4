"use client";

import {
    FilePlusIcon,
    FolderOpenIcon,
    GaugeIcon,
    LayersIcon,
    type LucideIcon,
    SaveIcon,
    SlidersHorizontalIcon,
    WrenchIcon,
} from "@weg-react-ui/icons";
import { Flex } from "@weg-react-ui/layout";
import {
    Sidebar as WEGSidebar,
    SidebarMainContent,
    SidebarMenuItemObject,
    SidebarProvider,
} from "@weg-react-ui/navigation";
import { useRouter } from "next/navigation";
import { FC, forwardRef, PropsWithChildren, SVGProps, useMemo } from "react";

const SteamSizeTurbineIcon = forwardRef<SVGSVGElement, SVGProps<SVGSVGElement>>(
    ({ className, ...props }, ref) => (
        <svg
            ref={ref}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
            {...props}
        >
            <path d="M3 8l18-4v16L3 16Z" />
            <path d="M9 6.7v10.6" />
            <path d="M15 5.3v13.4" />
        </svg>
    ),
) as unknown as LucideIcon;
SteamSizeTurbineIcon.displayName = "SteamSizeTurbineIcon";

export type SteamSizeMenuAction =
    | "new"
    | "open"
    | "save"
    | "catalog"
    | "Estator-catalog"
    | "valve-hp"
    | "valve-bp"
    | "materials";

export const Sidebar: FC<PropsWithChildren<{}>> = ({ children }) => {
    const router = useRouter();

    const dispatchAction = (action: SteamSizeMenuAction) => {
        router.push("/");
        window.dispatchEvent(
            new CustomEvent("steamsize:menu-action", { detail: { action } }),
        );
    };

    const sidebarItems: SidebarMenuItemObject[] = useMemo(
        () => [
            {
                title: "SteamSize",
                icon: SteamSizeTurbineIcon,
                subMenu: [
                    {
                        title: "Novo",
                        icon: FilePlusIcon,
                        onClick: () => dispatchAction("new"),
                    },
                    {
                        title: "Abrir",
                        icon: FolderOpenIcon,
                        onClick: () => dispatchAction("open"),
                    },
                    {
                        title: "Salvar",
                        icon: SaveIcon,
                        onClick: () => dispatchAction("save"),
                    },
                    {
                        title: "Rotor - Perfil",
                        icon: WrenchIcon,
                        onClick: () => dispatchAction("catalog"),
                    },
                    {
                        title: "Estator - Perfil",
                        icon: WrenchIcon,
                        onClick: () => dispatchAction("Estator-catalog"),
                    },
                    {
                        title: "Válvula HP",
                        icon: GaugeIcon,
                        onClick: () => dispatchAction("valve-hp"),
                    },
                    {
                        title: "Válvula BP",
                        icon: SlidersHorizontalIcon,
                        onClick: () => dispatchAction("valve-bp"),
                    },
                    {
                        title: "Materiais",
                        icon: LayersIcon,
                        onClick: () => dispatchAction("materials"),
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