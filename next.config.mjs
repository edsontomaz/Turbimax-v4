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
    ],
    experimental: {
        turbopackFileSystemCacheForDev: false,
        optimizePackageImports: [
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
