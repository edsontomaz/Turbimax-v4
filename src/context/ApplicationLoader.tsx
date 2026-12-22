"use client";

import { PageLoader } from "@weg-react-ui/overlay";
import { createContext, useState } from "react";

import { ApplicationLoaderContextType } from "@/types";

const ApplicationLoaderContext = createContext<ApplicationLoaderContextType>({
    setLoading: () => {},
});

const ApplicationLoaderProvider = ({ children }: { children: React.ReactNode }) => {
    const [loading, setLoading] = useState(false);

    return (
        <ApplicationLoaderContext.Provider value={{ setLoading }}>
            {loading && <PageLoader />}
            {children}
        </ApplicationLoaderContext.Provider>
    );
};

export { ApplicationLoaderContext, ApplicationLoaderProvider };
