"use client";

import { Button } from "@weg-react-ui/buttons";
import { Message } from "@weg-react-ui/feedback";
import { Fieldset, Form, useForm } from "@weg-react-ui/form";
import { BanIcon, EditIcon, HomeIcon, ListCheckIcon, RefreshCwIcon, SaveIcon } from "@weg-react-ui/icons";
import { Grid } from "@weg-react-ui/layout";
import { useDialog, useToast } from "@weg-react-ui/overlay";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { PageLayout } from "@/components/application/PageLayout";
import { UserLookup } from "@/components/lookups";
import { todoSchema } from "@/services/todos/schema";
import { updateTodo } from "@/services/todos/todos";
import type { Todo } from "@/types/todos";
import type { UserOutput } from "@/types/users";

export function TodoEditForm({ todoData, userData }: { todoData: Todo; userData?: UserOutput }) {
    const [fetchError, setFetchError] = useState<{ title: string; message?: string }>();
    const { success } = useToast();
    const { showQuestion } = useDialog();
    const router = useRouter();

    const defaultValues = useMemo<Todo>(
        () => ({
            id: todoData.id,
            todo: todoData.todo || "",
            completed: Boolean(todoData.completed),
            userId: todoData.userId || 1,
            user: userData,
        }),
        [todoData, userData],
    );

    const form = useForm({
        schema: todoSchema,
        defaultValues,
        mode: "onChange",
    });

    const handleOnResetClick = () => {
        showQuestion(
            "Are you sure you want to reset form to original values?",
            { yes: "Yes, reset", no: "No, keep editing" },
            "primary",
            (answer) => answer && form.reset(defaultValues),
        );
    };

    const handleOnCancelClick = () => {
        showQuestion(
            "Are you sure you want to cancel editing? All unsaved changes will be lost.",
            { yes: "Yes, cancel", no: "No, keep editing" },
            "primary",
            (answer) => answer && setTimeout(() => router.push(`/todos/${todoData.id}/details`), 300),
        );
    };

    const onSubmit = async (raw: Todo) => {
        try {
            const payload = {
                ...raw,
                userId: raw.user?.id || raw.userId,
            };
            const result = await updateTodo(payload);
            success(`Todo "${result.todo}" updated successfully!`, { containerId: "root" });
            setFetchError(undefined);
            router.push(`/todos/`);
        } catch (error) {
            setFetchError({
                title: "Error updating todo",
                message: (error as Error).message,
            });
        }
    };

    return (
        <PageLayout
            form={form}
            title="Editing Todo"
            subtitle="Update todo information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/todos", icon: ListCheckIcon, label: "Todos" },
                { url: `/todos/${todoData.id}/edit`, icon: EditIcon, label: "Editing Todo" },
            ]}
            actions={
                <>
                    <Button
                        key="btn-save"
                        color="primary"
                        type="submit"
                        loading={form.formState.isSubmitting}
                        icon={SaveIcon}
                    >
                        Save
                    </Button>
                    <Button
                        key="btn-reset"
                        variant="basic"
                        color="neutral"
                        icon={RefreshCwIcon}
                        onClick={handleOnResetClick}
                    >
                        Reset
                    </Button>
                    <Button
                        key="btn-cancel"
                        variant="basic"
                        color="neutral"
                        icon={BanIcon}
                        onClick={handleOnCancelClick}
                    >
                        Cancel
                    </Button>
                </>
            }
            message={
                <>
                    <Message type="info" closeable>
                        <Message.Indicator />
                        <Message.Content>
                            <Message.Title>Mock Information</Message.Title>
                            <Message.Description>
                                Updating todo will simulate PUT request and return updated todo.
                            </Message.Description>
                        </Message.Content>
                    </Message>
                    {Object.keys(form.formState.errors).length > 0 && (
                        <Message type="error">
                            <Message.Indicator />
                            <Message.Content>
                                <Message.Title>Some fields are invalid</Message.Title>
                                <Message.Description>Please check form and try again</Message.Description>
                            </Message.Content>
                        </Message>
                    )}
                    {fetchError && (
                        <Message type="error">
                            <Message.Indicator />
                            <Message.Content>
                                <Message.Title>{fetchError.title}</Message.Title>
                                <Message.Description>{fetchError.message}</Message.Description>
                            </Message.Content>
                        </Message>
                    )}
                </>
            }
            onSubmit={form.handleSubmit(onSubmit)}
        >
            <Fieldset legend="Todo Data">
                <Grid size={12} padded>
                    <Grid.Cell span={{ xs: 12, md: 2 }}>
                        <Form.Field.Text name="id" control={form.control} label="ID" disabled />
                    </Grid.Cell>
                    <Grid.Cell span={12}>
                        <Form.Field.Textarea name="todo" control={form.control} label="Todo" required rows={4} />
                    </Grid.Cell>
                    <Grid.Cell span={{ xs: 12, md: 4 }}>
                        <Form.Field name="userId" control={form.control} label="User" required>
                            <UserLookup setValue={form.setValue} getValues={form.getValues} />
                        </Form.Field>
                    </Grid.Cell>
                    <Grid.Cell span={{ xs: 12, md: 4 }}>
                        <Form.Field.Switch
                            name="completed"
                            control={form.control}
                            label="Status"
                            switchLabel="Task is completed"
                        />
                    </Grid.Cell>
                </Grid>
            </Fieldset>
        </PageLayout>
    );
}
