declare global {
    namespace NodeJS {
        interface ProcessEnv {
            CUSTOM_ENV_VALUE: string;
            }
    }
}
export {};