"use client";

import { Form } from "@weg-react-ui/form";
import { Box, Flex } from "@weg-react-ui/layout";
import { Breadcrumb } from "@weg-react-ui/navigation";
import { Text, Title } from "@weg-react-ui/typography";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import type { PageLayoutProps } from "@/types/pageLayout";

export function PageLayout({
    title,
    subtitle,
    form,
    icon,
    actions,
    children,
    message,
    onSubmit,
    breadcrumb,
}: PageLayoutProps) {
    const Icon = icon || null;

    const router = useRouter();

    const crumbs = useMemo(() => {
        if (!breadcrumb) return [];
        return breadcrumb.map((item) => ({
            label: item.label,
            icon: item.icon,
            onClick: () => router.push(item?.url),
        }));
    }, [breadcrumb]);

    const pageLayoutContent = (
        <>
            {breadcrumb && breadcrumb.length > 0 && (
                <Box className="p-1 bg-surface" padded={false} background="neutral" borderStyle="hidden">
                    <Breadcrumb size="xs" items={crumbs} color="primary" />
                </Box>
            )}
            <Box
                className={`bg-surface py-4 *:px-4 flex flex-col space-y-2 overflow-y-auto ${breadcrumb && breadcrumb.length > 0 ? " max-h-[calc(100vh-174px)]" : "max-h-[calc(100vh-118px)]"}`}
                padded={false}
                borderStyle="hidden"
                background="neutral"
            >
                <div>
                    <Title className="flex items-center gap-2" size="2xl">
                        {Icon && <Icon className="icon-lg" />}
                        {title}
                    </Title>
                    {subtitle ? (
                        <Text size="md" color="neutral">
                            {subtitle}
                        </Text>
                    ) : null}
                </div>
                {message && (
                    <Flex direction="column" gap="small">
                        {message}
                    </Flex>
                )}
                <div className="flex-1 min-h-0 overflow-auto p-2">{children}</div>
                <Flex className="pt-2" align="center" gap="small">
                    {actions}
                </Flex>
            </Box>
        </>
    );

    if (form) {
        return (
            <Form className="min-h-0 flex" form={form} onSubmit={onSubmit} noValidate>
                <Flex direction="column" wrap="noWrap">
                    {pageLayoutContent}
                </Flex>
            </Form>
        );
    } else {
        return (
            <Flex className="min-h-0" direction="column" wrap="noWrap">
                {pageLayoutContent}
            </Flex>
        );
    }
}
