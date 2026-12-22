"use client";

import { Theme, useTheme } from "@weg-react-ui/core";
import { MonitorIcon, MoonIcon, SunIcon, SunMoonIcon } from "@weg-react-ui/icons";
import { Topbar } from "@weg-react-ui/navigation";
import { Menu } from "@weg-react-ui/overlay";
import { useEffect, useState } from "react";

export const ActionChangeTheme = () => {
    const [menuContainer, setMenuContainer] = useState<HTMLElement | null>(null);
    const { theme, setTheme } = useTheme();

    const handleOnTogleThemeClick = (value: string) => setTheme(value as Theme);

    useEffect(() => {
        setMenuContainer(document.getElementById("weg-topbar"));
    }, []);

    if (menuContainer === null) {
        return null;
    }

    return (
        <Menu>
            <Menu.Trigger asChild>
                <Topbar.Action icon={SunMoonIcon} tooltip="Change Theme" />
            </Menu.Trigger>
            <Menu.Content container={menuContainer} align="end" onCloseAutoFocus={(e) => e.preventDefault()}>
                <Menu.RadioGroup value={theme} onValueChange={handleOnTogleThemeClick}>
                    <Menu.RadioItem key="light" value="light" icon={SunIcon}>
                        Light Theme
                    </Menu.RadioItem>
                    <Menu.RadioItem key="dark" value="dark" icon={MoonIcon}>
                        Dark Theme
                    </Menu.RadioItem>
                    <Menu.RadioItem key="system" value="system" icon={MonitorIcon}>
                        System Theme
                    </Menu.RadioItem>
                </Menu.RadioGroup>
            </Menu.Content>
        </Menu>
    );
};
 
