"use client";

import { Button } from "@weg-react-ui/buttons";
import { RefreshCwIcon, Undo2Icon } from "@weg-react-ui/icons";
import { Box, Container, Flex } from "@weg-react-ui/layout";
import { Accordion } from "@weg-react-ui/panel";
import { Text, Title } from "@weg-react-ui/typography";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Props = {
    context: "global" | "application";
    error: Error;
    reset: () => void;
};

export default function ApplicationError({ context, error, reset }: Props) {
    const router = useRouter();

    useEffect(() => {
        console.error(error);
    }, []);

    const handleOnBackToHomeClick = () => {
        setTimeout(() => router.push("/"), 0);
    };

    const handleOnResetClick = () => {
        setTimeout(() => reset(), 0);
    };

    return (
        <div className={`w-full  overflow-auto ${context === "global" ? "h-full" : "h-[calc(100vh-150px)]"}`}>
            <Container className="h-full" maxWidth="md">
                <Flex className="h-full w-full">
                    <Flex
                        className="w-full"
                        direction="column"
                        justify="center"
                        align="center"
                        wrap="noWrap"
                        gap="large"
                    >
                        <Flex justify="center" className="w-72 h-72">
                            <Image width={300} height={250} src="/images/error-page.webp" alt="error page image" />
                        </Flex>
                        <Flex justify="center">
                            <Title size="3xl">Something went wrong!</Title>
                        </Flex>
                        <Text size="xl">{error.message}</Text>
                        <Accordion className="w-full bg-background" type="single" collapsible>
                            <Accordion.Item value="stack">
                                <Accordion.Header>Error stack</Accordion.Header>
                                <Accordion.Content>
                                    <Flex direction="row" gap="medium">
                                        <Box className="w-full" shadow="none" borderStyle="hidden" padded={false}>
                                            <Title size="md">Stack:</Title>
                                            {error.stack}
                                        </Box>
                                        <Box className="w-full" shadow="none" borderStyle="hidden" padded={false}>
                                            <Title size="md">Component Stack:</Title>
                                            N/A
                                        </Box>
                                    </Flex>
                                </Accordion.Content>
                            </Accordion.Item>
                        </Accordion>
                        <Flex wrap="noWrap" gap="medium" justify="center">
                            <Button
                                className="mb-8"
                                icon={RefreshCwIcon}
                                onClick={handleOnResetClick}
                                variant="outline"
                            >
                                Try Again
                            </Button>
                            {context === "application" && (
                                <Button className="mb-8" icon={Undo2Icon} onClick={handleOnBackToHomeClick}>
                                    Back to Home
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Flex>
            </Container>
        </div>
    );
}
