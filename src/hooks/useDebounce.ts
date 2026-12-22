import { useRef } from "react";

export const useDebounce = <T extends (...args: Array<any>) => void>(fn: T, delay: number) => {
    const timeout = useRef<NodeJS.Timeout | null>(null);

    return (...args: Parameters<T>) => {
        if (timeout.current) {
            clearTimeout(timeout.current);
        }

        timeout.current = setTimeout(() => fn(...args), delay);
    };
};
