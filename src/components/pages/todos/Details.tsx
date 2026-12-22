"use client";

import { Button } from "@weg-react-ui/buttons";
import { Field, Fieldset } from "@weg-react-ui/form";
import { BanIcon, EditIcon, HomeIcon, ListCheckIcon, SearchIcon } from "@weg-react-ui/icons";
import { Input } from "@weg-react-ui/inputs";
import { Grid } from "@weg-react-ui/layout";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { PageLayout } from "@/components/application/PageLayout";
import type { Todo } from "@/types/todos";
import type { UserOutput } from "@/types/users";

export function TodoDetailsForm({ todoData, userData }: { todoData: Todo; userData?: UserOutput }) {
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleOnEditClick = () => {
        setLoading(true);
        router.push(`/todos/${todoData.id}/edit`);
    };

    const handleOnCancelClick = () => {
        router.push("/todos");
    };

    useEffect(() => {
        setLoading(false);
    }, []);

    return (
        <PageLayout
            title="Todo Details"
            subtitle="View todo information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/todos", icon: ListCheckIcon, label: "Todos" },
                { url: `/todos/${todoData.id}/details`, icon: SearchIcon, label: "Todo Details" },
            ]}
            actions={
                <>
                    <Button
                        key="btn-edit"
                        color="primary"
                        type="button"
                        onClick={handleOnEditClick}
                        icon={EditIcon}
                        loading={loading}
                    >
                        Edit
                    </Button>
                    <Button
                        key="btn-cancel"
                        type="button"
                        variant="basic"
                        color="neutral"
                        onClick={handleOnCancelClick}
                        icon={BanIcon}
                    >
                        Cancel
                    </Button>
                </>
            }
        >
            <Fieldset legend="Todo Data">
                <Grid size={12} padded>
                    <Grid.Cell span={{ xs: 12, md: 2 }}>
                        <Field label="ID">
                            <Input.Text disabled value={String(todoData.id)} />
                        </Field>
                    </Grid.Cell>
                    <Grid.Cell span={12}>
                        <Field label="Todo">
                            <Input.Textarea disabled rows={4} value={todoData.todo} />
                        </Field>
                    </Grid.Cell>
                    <Grid.Cell span={{ xs: 12, md: 4 }}>
                        <Field label="User">
                            <Input.Text disabled value={userData?.username || "-"} />
                        </Field>
                    </Grid.Cell>
                    <Grid.Cell span={{ xs: 12, md: 4 }}>
                        <Field label="Status">
                            <Input.Switch label={"Task is completed"} disabled checked={Boolean(todoData.completed)} />
                        </Field>
                    </Grid.Cell>
                </Grid>
            </Fieldset>
        </PageLayout>
    );
}
