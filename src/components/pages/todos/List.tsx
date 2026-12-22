"use client";

import { Button } from "@weg-react-ui/buttons";
import { Message } from "@weg-react-ui/feedback";
import { EditIcon, HomeIcon, ListCheckIcon, PlusCircleIcon, SearchIcon, Trash2Icon } from "@weg-react-ui/icons";
import { Tooltip, useDialog } from "@weg-react-ui/overlay";
import type { ColDef } from "ag-grid-community";
import type { CustomCellRendererProps } from "ag-grid-react";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { useMemo, useState } from "react";

import { DataTable } from "@/components/application/data-table/DataTable";
import { PageLayout } from "@/components/application/PageLayout";
import { useApplicationLoader } from "@/hooks/useApplicationLoader";
import { deleteTodo, getTodos } from "@/services/todos/todos";
import type { DataTableProps, Todo } from "@/types";

export function List() {
    const [error, setError] = useState<string | null>(null);

    const router = useRouter();
    const { showQuestion, showSuccess } = useDialog();
    const { setLoading } = useApplicationLoader();

    const fetchTodos: DataTableProps<Todo>["onFetchData"] = async ({ nextPage, limit, globalFilter }) => {
        const skip = (nextPage - 1) * limit;
        const result = await getTodos({
            limit,
            skip,
            search: globalFilter,
        });

        return {
            data: result.todos,
            total: result.total,
        };
    };

    const handleOnFetchDataError = (fetchError: Error) => {
        setError(fetchError.message);
    };

    const handleOnNewTodoClick = () => {
        router.push("/todos/create");
    };

    const handleOnDetailTodoClick = (event: MouseEvent<HTMLButtonElement>) => {
        const { todoId } = event.currentTarget.dataset;
        if (todoId) router.push(`/todos/${todoId}/details`);
    };

    const handleOnEditTodoClick = (event: MouseEvent<HTMLButtonElement>) => {
        const { todoId } = event.currentTarget.dataset;
        if (todoId) router.push(`/todos/${todoId}/edit`);
    };

    const handleOnDeleteTodoClick = (event: MouseEvent<HTMLButtonElement>) => {
        const { todoId } = event.currentTarget.dataset;
        if (!todoId) return;

        showQuestion(
            "Are you sure you want to delete this todo?",
            {
                yes: "Yes",
                no: "No",
            },
            "primary",
            async (answer) => {
                if (!answer) return;

                setLoading(true);
                try {
                    await deleteTodo(Number(todoId));
                    showSuccess("Todo deleted successfully");
                    setError(null);
                } catch (deleteError) {
                    setError(
                        deleteError instanceof Error ? deleteError.message : "An error occurred while deleting todo",
                    );
                } finally {
                    setLoading(false);
                }
            },
        );
    };

    const columns = useMemo<Array<ColDef<Todo>>>(
        () => [
            {
                headerName: "Actions",
                headerClass: "*:*:*:justify-center",
                sortable: false,
                filter: false,
                resizable: false,
                maxWidth: 140,
                cellRenderer: (params: CustomCellRendererProps<Todo>) => (
                    <>
                        <Tooltip>
                            <Tooltip.Trigger asChild>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    radius="full"
                                    icon={SearchIcon}
                                    tabIndex={-1}
                                    data-todo-id={params.data?.id}
                                    onClick={handleOnDetailTodoClick}
                                />
                            </Tooltip.Trigger>
                            <Tooltip.Content align="start" alignOffset={-50}>
                                Click to view full data
                            </Tooltip.Content>
                        </Tooltip>
                        <Tooltip>
                            <Tooltip.Trigger asChild>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    radius="full"
                                    icon={EditIcon}
                                    tabIndex={-1}
                                    data-todo-id={params.data?.id}
                                    onClick={handleOnEditTodoClick}
                                />
                            </Tooltip.Trigger>
                            <Tooltip.Content align="start" alignOffset={-50}>
                                Click to edit todo
                            </Tooltip.Content>
                        </Tooltip>
                        <Tooltip>
                            <Tooltip.Trigger asChild>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    radius="full"
                                    icon={Trash2Icon}
                                    tabIndex={-1}
                                    color="negative"
                                    data-todo-id={params.data?.id}
                                    onClick={handleOnDeleteTodoClick}
                                />
                            </Tooltip.Trigger>
                            <Tooltip.Content align="start" alignOffset={-50}>
                                Click to delete todo
                            </Tooltip.Content>
                        </Tooltip>
                    </>
                ),
            },
            { field: "todo", headerName: "Todo", sortable: false },
            {
                field: "completed",
                headerName: "Completed",
                maxWidth: 120,
                sortable: false,
                cellRenderer: (params: CustomCellRendererProps<Todo>) => (params.value ? "Yes" : "No"),
            },
            {
                field: "user.firstName",
                maxWidth: 150,
                headerName: "User First Name",
                sortable: false,
            },
            {
                field: "user.username",
                maxWidth: 150,
                headerName: "User Username",
                sortable: false,
            },
            {
                field: "user.email",
                headerName: "User Email",
                sortable: false,
            },
        ],
        [],
    );

    return (
        <PageLayout
            title="List of Todos"
            subtitle="View and manage all todos registered in the system"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/todos", icon: ListCheckIcon, label: "Todos" },
            ]}
            icon={ListCheckIcon}
            message={
                error ? (
                    <Message type="error">
                        <Message.Content>{error}</Message.Content>
                    </Message>
                ) : null
            }
        >
            <DataTable
                actions={[
                    <Button key="btn-new-todo" icon={PlusCircleIcon} onClick={handleOnNewTodoClick}>
                        New Todo
                    </Button>,
                ]}
                columns={columns}
                onFetchData={fetchTodos}
                onFetchDataError={handleOnFetchDataError}
            />
        </PageLayout>
    );
}
