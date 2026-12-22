"use client";

import { Skeleton } from "@weg-react-ui/feedback";
import { Fieldset } from "@weg-react-ui/form";
import { Flex, Grid } from "@weg-react-ui/layout";

export const TodoSkeleton = () => {
    return (
        <Fieldset legend="Todo Data">
            <Grid size={12} padded>
                <Grid.Cell span={{ xs: 12, md: 2 }}>
                    <Flex direction="column" gap="tiny">
                        <Skeleton.Rectangle className="h-4" length="short" />
                        <Skeleton.Rectangle length="full" />
                    </Flex>
                </Grid.Cell>
                <Grid.Cell span={12}>
                    <Flex direction="column" gap="tiny">
                        <Skeleton.Rectangle className="h-4" length="short" />
                        <Skeleton.Rectangle className="h-24" length="full" />
                    </Flex>
                </Grid.Cell>
                <Grid.Cell span={{ xs: 12, md: 4 }}>
                    <Flex direction="column" gap="tiny">
                        <Skeleton.Rectangle className="h-4" length="short" />
                        <Skeleton.Rectangle length="full" />
                    </Flex>
                </Grid.Cell>
                <Grid.Cell span={{ xs: 12, md: 4 }}>
                    <Flex direction="column" gap="tiny">
                        <Skeleton.Rectangle className="h-4" length="short" />
                        <Skeleton.Rectangle length="full" />
                    </Flex>
                </Grid.Cell>
            </Grid>
        </Fieldset>
    );
};
