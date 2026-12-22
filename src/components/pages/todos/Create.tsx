"use client";

import { Button } from "@weg-react-ui/buttons";
import { Message } from "@weg-react-ui/feedback";
import { Fieldset, Form, useForm } from "@weg-react-ui/form";
import { BanIcon, HomeIcon, ListCheckIcon, PlusCircleIcon, RefreshCwIcon, SaveIcon } from "@weg-react-ui/icons";
import { Grid } from "@weg-react-ui/layout";
import { useDialog, useToast } from "@weg-react-ui/overlay";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { PageLayout } from "@/components/application/PageLayout";
import { UserLookup } from "@/components/lookups";
import { todoSchema } from "@/services/todos/schema";
import { createTodo } from "@/services/todos/todos";
import type { Todo } from "@/types/todos";

export function TodoCreateForm() {
    const [fetchError, setFetchError] = useState<{ title: string; message?: string }>();
    const { success } = useToast();
    const { showQuestion } = useDialog();
    const router = useRouter();

    const defaultValues = useMemo<Todo>(
        () => ({
            todo: "",
            completed: false,
            userId: 0,
            user: undefined,
        }),
        [],
    );

    const form = useForm({
        schema: todoSchema,
        defaultValues,
        mode: "onChange",
    });

    const handleOnResetClick = () => {
        showQuestion(
            "Are you sure you want to reset form?",
            { yes: "Yes, reset", no: "No, keep editing" },
            "primary",
            (answer) => answer && form.reset(defaultValues),
        );
    };

    const handleOnCancelClick = () => {
        showQuestion(
            "Are you sure you want to cancel creating new todo? All unsaved changes will be lost.",
            { yes: "Yes, cancel", no: "No, keep creating" },
            "primary",
            (answer) => answer && setTimeout(() => router.push("/todos"), 300),
        );
    };

    const onSubmit = async (raw: Todo) => {
        try {
            const payload = {
                ...raw,
                userId: raw.user?.id || raw.userId,
            };
            const result = await createTodo(payload);
            success(`Todo "${result.todo}" created successfully!`, { containerId: "root" });
            setFetchError(undefined);
            router.push("/todos");
        } catch (error) {
            setFetchError({
                title: "Error creating todo",
                message: (error as Error).message,
            });
        }
    };

    return (
        <PageLayout
            form={form}
            title="Creating a Todo"
            subtitle="Fill in the form below to register a new todo in the system"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/todos", icon: ListCheckIcon, label: "Todos" },
                { url: "/todos/create", icon: PlusCircleIcon, label: "Creating Todo" },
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
                                Creating todo will simulate POST request and return created todo with generated id.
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
                    <Grid.Cell span={12}>
                        <Form.Field.Textarea
                            name="todo"
                            control={form.control}
                            label="Todo"
                            required
                            rows={4}
                            placeholder="Write todo..."
                        />
                    </Grid.Cell>
                    <Grid.Cell span={{ xs: 12, md: 4 }}>
                        <Form.Field name="userId" control={form.control} label="User" required>
                            <UserLookup getValues={form.getValues} setValue={form.setValue} />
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
