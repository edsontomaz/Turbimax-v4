import { UseFormReturn } from "@weg-react-ui/form";
import type { LucideIcon } from "@weg-react-ui/icons";
import { WEGIcon } from "@weg-react-ui/inputs";
import type { ReactNode, SyntheticEvent } from "react";

export type PageLayoutProps = {
    title: ReactNode;
    subtitle?: ReactNode;
    icon?: LucideIcon;
    actions?: ReactNode;
    children: ReactNode;
    message?: ReactNode;
    form?: UseFormReturn<any>;
    onSubmit?: (e: SyntheticEvent<HTMLFormElement>) => void;
    breadcrumb?: { icon: WEGIcon; label: string; url: string }[];
};
