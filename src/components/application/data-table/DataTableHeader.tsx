import { SearchIcon } from "@weg-react-ui/icons";
import { Input } from "@weg-react-ui/inputs";
import { Flex } from "@weg-react-ui/layout";
import type { ChangeEvent } from "react";

import { useDebounce } from "@/hooks";
import type { DataTableHeaderProps } from "@/types/dataTable";

export const DataTableHeader = ({ actions, showGlobalFilter = true, onFilter }: DataTableHeaderProps) => {
    const debouncedFilter = useDebounce(onFilter, 500);

    const handleOnFilterChagen = (e: ChangeEvent<HTMLInputElement>) => {
        debouncedFilter(e.target.value);
    };

    return (
        <Flex justify="between" wrap="noWrap">
            <div>{actions}</div>
            {showGlobalFilter && (
                <Input.Text
                    radius="full"
                    clearable
                    icon={{ icon: SearchIcon, name: "Search" }}
                    className="w-1/2 md:w-2/5 lg:w-2/6 xl:w-1/6"
                    placeholder="Search..."
                    onChange={handleOnFilterChagen}
                />
            )}
        </Flex>
    );
};
