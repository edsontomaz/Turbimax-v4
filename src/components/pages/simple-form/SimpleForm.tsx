"use client";

import { Button } from "@weg-react-ui/buttons";
import { Form, useForm } from "@weg-react-ui/form";
import { FileEditIcon, HomeIcon, RefreshCcwIcon, SaveIcon } from "@weg-react-ui/icons";
import { Flex, Grid } from "@weg-react-ui/layout";
import { Text, Title } from "@weg-react-ui/typography";
import { useState } from "react";

import { PageLayout } from "@/components/application/PageLayout";
import { materialFormSchema, MaterialFormValues } from "@/types/simpleForm";

export const SimpleForm = () => {
    const [submittedData, setSubmittedData] = useState<MaterialFormValues | null>(null);

    const form = useForm({
        schema: materialFormSchema,
        defaultValues: {
            code: "",
            description: "",
            category: "",
            unit: "UN",
            weight: 0,
        },
    });

    const onSubmit = (values: MaterialFormValues) => {
        setSubmittedData(values);
    };

    const handleReset = () => {
        form.reset();
        setSubmittedData(null);
    };

    return (
        <PageLayout
            title="Simple Form"
            form={form}
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/simple-form", icon: FileEditIcon, label: "Simple Form" },
            ]}
            subtitle={
                <>
                    This page is a <strong>mock example</strong> of a material registration form built with the
                    <strong> WEG Design System</strong>. Use it as a reference for how to structure forms and layout
                    components in this boilerplate.
                </>
            }
            onSubmit={form.handleSubmit(onSubmit)}
            actions={
                <>
                    <Button type="submit" icon={SaveIcon}>
                        Save{" "}
                    </Button>
                    <Button type="button" variant="basic" color="neutral" icon={RefreshCcwIcon} onClick={handleReset}>
                        Reset
                    </Button>
                </>
            }
        >
            <Flex as="main" direction="column" gap="large">
                <Grid gap="medium" size={12}>
                    <Grid.Cell span={{ sm: 12, md: 4 }}>
                        <Flex direction="column" gap="tiny">
                            <Form.Field.Text
                                name="code"
                                control={form.control}
                                label="Material code"
                                placeholder="e.g. MAT-0001"
                                required
                            />
                        </Flex>
                    </Grid.Cell>

                    <Grid.Cell span={12}>
                        <Flex direction="column" gap="tiny">
                            <Form.Field.Textarea
                                name="description"
                                control={form.control}
                                label="Description"
                                placeholder="Short description of the material"
                                rows={3}
                                required
                            />
                        </Flex>
                    </Grid.Cell>

                    <Grid.Cell span={{ sm: 12, md: 4 }}>
                        <Flex direction="column" gap="tiny">
                            <Form.Field.Text
                                name="category"
                                control={form.control}
                                label="Category"
                                placeholder="e.g. Raw material, Component"
                            />
                        </Flex>
                    </Grid.Cell>

                    <Grid.Cell span={{ sm: 6, md: 4 }}>
                        <Flex direction="column" gap="tiny">
                            <Form.Field.Text
                                name="unit"
                                control={form.control}
                                label="Unit"
                                placeholder="e.g. UN, KG"
                            />
                        </Flex>
                    </Grid.Cell>

                    <Grid.Cell span={{ sm: 6, md: 4 }}>
                        <Flex direction="column" gap="tiny">
                            <Form.Field.Number
                                name="weight"
                                control={form.control}
                                label="Weight (kg)"
                                placeholder="e.g. 10.5"
                                controls={false}
                                min={0}
                                step={0.01}
                            />
                        </Flex>
                    </Grid.Cell>
                    <Grid.Cell span={12}>
                        <Flex direction="row" gap="medium" justify="start" className="mt-6"></Flex>
                    </Grid.Cell>
                </Grid>
                {submittedData && (
                    <Flex direction="column" gap="small" className="mt-8">
                        <Title size="lg">Last submitted payload (mock)</Title>
                        <Text size="sm">
                            This data is not persisted anywhere. It is only shown here to illustrate how you can handle
                            form submissions on the client side.
                        </Text>
                        <pre className="text-xs bg-surface-2 p-4 rounded-md overflow-auto">
                            {JSON.stringify(submittedData, null, 2)}
                        </pre>
                    </Flex>
                )}
            </Flex>
        </PageLayout>
    );
};
