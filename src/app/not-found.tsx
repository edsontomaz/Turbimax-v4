"use client";

import { Button } from "@weg-react-ui/buttons";
import { Undo2Icon } from "@weg-react-ui/icons";
import { Flex } from "@weg-react-ui/layout";
import { Image } from "@weg-react-ui/media";
import { Title } from "@weg-react-ui/typography";
import NextImage from "next/image";
import { useRouter } from "next/navigation";

export default function NotFoundPage() {
    const router = useRouter();

    const handleOnBackToHomeClick = () => {
        router.push("/");
    };

    return (
        <Flex
            className="w-full h-[calc(100vh-120px)]"
            direction="column"
            justify="center"
            alignItems="center"
            gap="large"
        >
            <Image width={270} height={270} className="border-none bg-transparent">
                <Image.Fallback />
                <Image.Custom>
                    {({ onError, onLoad }) => (
                        <NextImage
                            alt="Not found image"
                            src="/images/error-404.webp"
                            onError={onError}
                            onLoad={onLoad}
                            width={270}
                            height={270}
                        />
                    )}
                </Image.Custom>
            </Image>
            <Title size="xl">Sorry, the page you’re looking for isn’t here anymore or never existed.</Title>
            <Button icon={Undo2Icon} onClick={handleOnBackToHomeClick}>
                Back to Home
            </Button>
        </Flex>
    );
}
