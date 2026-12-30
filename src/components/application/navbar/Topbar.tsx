"use client";

import { HelpCircleIcon } from "@weg-react-ui/icons";
import { Topbar as WEGTopbar } from "@weg-react-ui/navigation";
import { useRouter } from "next/navigation";
import { ActionChangeTheme } from "./ActionChangeTheme";
export const Topbar = () => {
    const router = useRouter();

    const handleOnLogoClick = () => {
        router.push("/");
    };

    const handleOnHelpClick = () => {
        window.open(
            "https://eaportal.weg.net/documentation/daq/agd/arq/weg-developers-suite/documentation/home",
            "_blank",
        );
    };

    return (
        <WEGTopbar variant="solid">
            <WEGTopbar.SidebarTrigger />
            <WEGTopbar.Logo title="SteamSize" onClick={handleOnLogoClick} />
            <WEGTopbar.ActionContainer>
                <ActionChangeTheme />
                <WEGTopbar.Action icon={HelpCircleIcon} tooltip="Help" onClick={handleOnHelpClick} />
            </WEGTopbar.ActionContainer>
        </WEGTopbar>
    );
};