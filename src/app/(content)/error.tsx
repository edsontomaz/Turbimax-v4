"use client";

import ApplicationError from "@/components/application/Error";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return <ApplicationError context="application" error={error} reset={reset} />;
}
