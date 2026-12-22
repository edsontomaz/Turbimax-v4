"use client";

import ApplicationError from "@/components/application/Error";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return <ApplicationError context="global" error={error} reset={reset} />;
}
