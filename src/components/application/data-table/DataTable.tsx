"use client";

import { DataTable as WEGDataTable } from "@weg-react-ui/data-table";
import { Box, Flex } from "@weg-react-ui/layout";
import type { ColumnState, FilterChangedEvent, FilterModel } from "ag-grid-community";
import {
    ClientSideRowModelModule,
    ColumnApiModule,
    CustomFilterModule,
    DateFilterModule,
    NumberFilterModule,
    RowApiModule,
    RowAutoHeightModule,
    TextFilterModule,
} from "ag-grid-community";
import type { AgGridReact } from "ag-grid-react";
import { useEffect, useRef, useState } from "react";

import type { DataTableFetchDataParams, DataTableProps } from "@/types/dataTable";

import type { DataTableFooterRefType } from "./DataTableFooter";
import { DataTableFooter } from "./DataTableFooter";
import { DataTableHeader } from "./DataTableHeader";
import { LoadingOverlayComponent } from "./LoadingOverlayComponent";
import { NoRowsOverlayComponent } from "./NoRowsOverlayComponent";
import { sameColumnState } from "./utils";

export const DataTable = <T,>({
    columns,
    actions,
    showGlobalFilter = true,
    showTotalRows = true,
    showTotalPage = true,
    showPageSizeSelector = true,
    onFetchData,
    onFetchDataError,
}: DataTableProps<T>) => {
    const [pageSize, setPageSize] = useState(10);
    const [total, setTotal] = useState(0);

    const dataTableRef = useRef<AgGridReact>(null);
    const dataTableFooterRef = useRef<DataTableFooterRefType>(null);

    const dataTableReady = useRef(false);
    const fetchParams = useRef<DataTableFetchDataParams>({
        nextPage: 1,
        limit: 10,
        globalFilter: "",
        columnFilters: [],
        columnOrders: [],
    });

    const columnState = useRef<Array<ColumnState> | null>(null);
    const filterModel = useRef<FilterModel | null>(null);

    const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

    const doFetchData = async () => {
        dataTableRef.current?.api.setGridOption("loading", true);
        dataTableFooterRef.current?.disablePagination();
        try {
            const result = await onFetchData({
                limit: fetchParams.current.limit,
                nextPage: fetchParams.current.nextPage,
                globalFilter: fetchParams.current.globalFilter,
                columnFilters: fetchParams.current.columnFilters,
                columnOrders: fetchParams.current.columnOrders,
            });

            dataTableRef.current?.api.setGridOption("rowData", result.data);

            setTotal(result.total);
        } catch (error) {
            dataTableRef.current?.api.setGridOption("rowData", []);

            setTotal(0);
            onFetchDataError(error as Error);
        } finally {
            dataTableRef.current?.api.setGridOption("loading", false);
            dataTableFooterRef.current?.enablePagination();
        }
    };

    const saveState = () => {
        const api = dataTableRef.current?.api;
        if (!api) return;

        columnState.current = api.getColumnState();
    };

    const handleOnPageChange = (newPage: number) => {
        fetchParams.current.nextPage = newPage;
        if (!dataTableReady.current) return;
        void doFetchData();
    };

    const handleOnPageSizeChange = (newPageSize: number) => {
        setPageSize(newPageSize);
        fetchParams.current.nextPage = 1;
        fetchParams.current.limit = newPageSize;
        void doFetchData();
    };

    const handleOnDataTableReady = () => {
        dataTableReady.current = true;

        const api = dataTableRef.current?.api;

        if (!api) return;

        if (columnState.current && !sameColumnState(api.getColumnState(), columnState.current)) {
            api.applyColumnState({ state: columnState.current, applyOrder: true });
        }

        if (filterModel.current) {
            const current = api.getFilterModel();

            if (JSON.stringify(current) !== JSON.stringify(filterModel.current)) {
                api.setFilterModel(filterModel.current);
            }
        }

        void doFetchData();
    };

    const handleOnFilter = (value: string) => {
        fetchParams.current.nextPage = 1;
        fetchParams.current.globalFilter = value;

        void doFetchData();
    };

    const handleOnFilterChanged = (event: FilterChangedEvent<T>) => {
        const api = dataTableRef.current?.api;

        if (event.source === "api" || !api) return;

        fetchParams.current.nextPage = 1;
        fetchParams.current.columnFilters = [];

        const model = api.getFilterModel();
        const columnKeys = Object.keys(model);

        for (const column of columnKeys) {
            const data = model[column];

            fetchParams.current.columnFilters.push({
                colId: column,
                type: data.type,
                filterType: data.filterType,
                filter: data.filter,
            });
        }

        filterModel.current = model;

        void doFetchData();
    };

    const handleOnSortChanged = () => {
        const api = dataTableRef.current?.api;

        if (!api) return;

        fetchParams.current.nextPage = 1;
        fetchParams.current.columnOrders = [];

        const state = api.getColumnState();
        columnState.current = state;

        state.map((column) => {
            if (column.sort) {
                fetchParams.current.columnOrders!.push({
                    colId: column.colId,
                    direction: column.sort,
                    index: column.sortIndex,
                });
            }
        });

        void doFetchData();
    };

    const handleOnRowDataUpdated = () => {
        const api = dataTableRef.current?.api;

        if (!api) return;

        if (columnState.current && !sameColumnState(api.getColumnState(), columnState.current)) {
            api.applyColumnState({ state: columnState.current, applyOrder: true });
        }

        if (filterModel.current) {
            const current = api.getFilterModel();
            const saved = filterModel.current;
            if (JSON.stringify(current) !== JSON.stringify(saved)) {
                api.setFilterModel(saved);
            }
        }
    };

    const handleOnColumnMoved = () => {
        saveState();
    };

    const handleOnColumnResized = () => {
        saveState();
    };

    const handleOnColumnVisible = () => {
        saveState();
    };

    useEffect(() => {
        fetchParams.current.nextPage = dataTableFooterRef.current?.currentPage || 1;
        fetchParams.current.limit = pageSize;
    }, []);

    return (
        <Flex direction="column">
            <DataTableHeader actions={actions} showGlobalFilter={showGlobalFilter} onFilter={handleOnFilter} />
            <Box background="neutral" padded={false}>
                <WEGDataTable
                    ref={dataTableRef}
                    radius="none"
                    defaultColDef={{
                        comparator: () => 0,
                        flex: 1,
                    }}
                    domLayout="autoHeight"
                    columnDefs={columns}
                    suppressMultiSort
                    suppressDragLeaveHidesColumns
                    cellSelection={false}
                    resetRowDataOnUpdate={false}
                    animateRows={false}
                    alwaysPassFilter={() => true}
                    theme={{
                        wrapperBorder: "none",
                        rangeSelectionBorderColor: "transparent",
                    }}
                    modules={[
                        ClientSideRowModelModule,
                        ColumnApiModule,
                        CustomFilterModule,
                        RowApiModule,
                        RowAutoHeightModule,
                        TextFilterModule,
                        NumberFilterModule,
                        DateFilterModule,
                    ]}
                    noRowsOverlayComponent={NoRowsOverlayComponent}
                    loadingOverlayComponent={LoadingOverlayComponent}
                    onGridReady={handleOnDataTableReady}
                    onFilterChanged={handleOnFilterChanged}
                    onSortChanged={handleOnSortChanged}
                    onRowDataUpdated={handleOnRowDataUpdated}
                    onColumnMoved={handleOnColumnMoved}
                    onColumnResized={handleOnColumnResized}
                    onColumnVisible={handleOnColumnVisible}
                />
                <DataTableFooter
                    ref={dataTableFooterRef}
                    pageSize={pageSize}
                    totalPages={totalPages}
                    totalRows={total}
                    showTotalRows={showTotalRows}
                    showTotalPage={showTotalPage}
                    showPageSizeSelector={showPageSizeSelector}
                    onPageChange={handleOnPageChange}
                    onPageSizeChange={handleOnPageSizeChange}
                />
            </Box>
        </Flex>
    );
};
