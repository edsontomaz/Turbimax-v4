"use server";

export async function getEnvironments(): Promise<Partial<NodeJS.ProcessEnv>> {
    return {
        CUSTOM_ENV_VALUE: process.env.CUSTOM_ENV_VALUE,
        NODE_ENV: process.env.NODE_ENV,
        };
}