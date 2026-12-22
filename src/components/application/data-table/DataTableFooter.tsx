import { useBreakpoint } from "@weg-react-ui/core";
import type { SelectOptionType, SingleValue } from "@weg-react-ui/inputs";
import { Input } from "@weg-react-ui/inputs";
import { Flex, Separator } from "@weg-react-ui/layout";
import { Pagination } from "@weg-react-ui/navigation";
import { Text } from "@weg-react-ui/typography";
import { forwardRef, useImperativeHandle, useState } from "react";
import { twMerge } from "tailwind-merge";

import type { DataTableFooterProps } from "@/types/dataTable";

const pageSizeOptions: Array<SelectOptionType> = [
    { label: "10", value: 10 },
    { label: "50", value: 50 },
    { label: "100", value: 100 },
];

export type DataTableFooterRefType = {
    currentPage: number;
    changeCurrentPage: (page: number) => void;
    disablePagination: () => void;
    enablePagination: () => void;
};

export const DataTableFooter = forwardRef<DataTableFooterRefType, DataTableFooterProps>(
    (
        {
            showTotalRows = true,
            showTotalPage = true,
            showPageSizeSelector = true,
            totalRows = 0,
            totalPages = 1,
            pageSize = 10,
            onPageChange,
            onPageSizeChange,
        },
        ref,
    ) => {
        const [currentPage, setCurrentPage] = useState(1);
        const [paginationDisabled, setPaginationDisabled] = useState(false);

        const { isMobile } = useBreakpoint();

        const handleOnPageSizeChange = (newValue: SingleValue<SelectOptionType>) => {
            if (newValue) {
                onPageSizeChange(Number(newValue.value));
                setCurrentPage(1);
            }
        };

        const handleOnPageChange = (page: number) => {
            setCurrentPage(page);
            onPageChange(page);
        };

        useImperativeHandle(ref, () => ({
            currentPage: currentPage,
            changeCurrentPage: (page: number) => {
                setCurrentPage(page);
            },
            disablePagination: () => {
                setPaginationDisabled(true);
            },
            enablePagination: () => {
                setPaginationDisabled(false);
            },
        }));

        return (
            <Flex
                className={`p-1.5 border-t ${paginationDisabled ? "pointer-events-none" : ""}`}
                gap="medium"
                align="center"
                justify="between"
                wrap="noWrap"
            >
                <Flex wrap="noWrap" gap="medium" justify={isMobile ? "between" : "end"}>
                    <Flex wrap="noWrap" align="center" gap="small">
                        {showTotalRows && (
                            <Text className="text-nowrap" size="xs">
                                Rows: <strong>{totalRows}</strong>
                            </Text>
                        )}
                        {showTotalRows && showTotalPage && <Separator orientation="vertical" className="h-5!" />}
                        {showTotalPage && (
                            <Text className="text-nowrap" size="xs">
                                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
                            </Text>
                        )}
                        {showTotalPage && showPageSizeSelector && <Separator orientation="vertical" className="h-5!" />}
                        {showPageSizeSelector && (
                            <Flex wrap="noWrap" align="center" gap="tiny">
                                <Text className="text-nowrap" size="xs">
                                    Page Size:
                                </Text>{" "}
                                <Input.Select<SelectOptionType>
                                    size="xs"
                                    className="max-w-fit mb-0! min-h-7! max-h-7! *:min-h-7! *:*:pr-0.5"
                                    isMulti={false}
                                    value={pageSizeOptions.find((value) => value.value === pageSize)}
                                    options={pageSizeOptions}
                                    menuPlacement="top"
                                    isSearchable={false}
                                    onChange={handleOnPageSizeChange}
                                    classNames={{
                                        indicatorsContainer: ({ className }) => twMerge(className, "ml-0!"),
                                    }}
                                />
                            </Flex>
                        )}
                    </Flex>
                    <Flex align="end" justify="end" justifyItems="end" alignItems="end" wrap="noWrap">
                        <Pagination
                            initialPage={currentPage}
                            className={`*:space-x-0 w-fit mx-0 *:flex-nowrap ${paginationDisabled ? "pointer-events-none" : ""}`}
                            totalPages={!totalPages || totalPages < 1 ? 1 : totalPages}
                            onPageChange={handleOnPageChange}
                            size="xs"
                            variant="ghost"
                            compact={isMobile}
                        />
                    </Flex>
                </Flex>
            </Flex>
        );
    },
);
