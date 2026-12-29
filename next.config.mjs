import withBundleAnalyzer from "@next/bundle-analyzer";

/** @type {import('next').NextConfig} */
const nextConfig = {
    output: "standalone",
    allowedDevOrigins: ["10.67.4.83"],
    cacheComponents: true,
    reactStrictMode: true,
    poweredByHeader: false,
    compress: true,
    logging: {
        incomingRequests: true,
    },
    transpilePackages: [
        "next-auth",
        "@weg-react-ui/buttons",
        "@weg-react-ui/config",
        "@weg-react-ui/core",
        "@weg-react-ui/data",
        "@weg-react-ui/data-table",
        "@weg-react-ui/feedback",
        "@weg-react-ui/form",
        "@weg-react-ui/icons",
        "@weg-react-ui/inputs",
        "@weg-react-ui/layout",
        "@weg-react-ui/media",
        "@weg-react-ui/navigation",
        "@weg-react-ui/overlay",
        "@weg-react-ui/panel",
        "@weg-react-ui/typography",
    ],
    experimental: {
        turbopackFileSystemCacheForDev: false,
        optimizePackageImports: [
            "@weg-react-ui/buttons",
            "@weg-react-ui/config",
            "@weg-react-ui/core",
            "@weg-react-ui/data",
            "@weg-react-ui/data-table",
            "@weg-react-ui/feedback",
            "@weg-react-ui/form",
            "@weg-react-ui/icons",
            "@weg-react-ui/inputs",
            "@weg-react-ui/layout",
            "@weg-react-ui/media",
            "@weg-react-ui/navigation",
            "@weg-react-ui/overlay",
            "@weg-react-ui/panel",
            "@weg-react-ui/typography",
            "date-fns",
            "lucide-react",
        ],
    },
    modularizeImports: {
        "lodash-es": { transform: "lodash-es/{{member}}" },
        "lucide-react": {
            transform: "lucide-react/dist/esm/icons/{{member}}",
            skipDefaultConversion: true,
        },
    },
};

export default withBundleAnalyzer({
    enabled: !!process.env.ANALYZER,
    openAnalyzer: !!process.env.ANALYZER,
})(nextConfig);
