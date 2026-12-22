import type { ColDef, SortDirection } from "ag-grid-community";
import type { ReactNode } from "react";

export type DataTableProps<T> = {
    columns: Array<ColDef>;
    actions?: Array<ReactNode>;
    showGlobalFilter?: boolean;
    showTotalRows?: boolean;
    showTotalPage?: boolean;
    showPageSizeSelector?: boolean;
    onFetchData: (params: DataTableFetchDataParams) => Promise<{ data: Array<T>; total: number }>;
    onFetchDataError: (error: Error) => void;
};

export type DataTableFetchDataParams = {
    nextPage: number;
    limit: number;
    globalFilter?: string;
    columnFilters?: Array<DataTableColumnFilter>;
    columnOrders?: Array<DataTableColumnOrder>;
};

export type DataTableColumnFilter = {
    colId: string;
    type: string;
    filterType: string;
    filter: string;
};

export type DataTableColumnOrder = {
    colId: string;
    direction: SortDirection;
    index?: number | null;
};

export type DataTableFooterProps = {
    showTotalRows?: boolean;
    showTotalPage?: boolean;
    showPageSizeSelector?: boolean;
    totalRows?: number;
    totalPages?: number;
    pageSize?: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
};

export type DataTableHeaderProps = {
    actions?: ReactNode;
    showGlobalFilter?: boolean;
    onFilter: (value: string) => void;
};
