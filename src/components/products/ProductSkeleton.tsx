"use client";

import { Skeleton } from "@weg-react-ui/feedback";
import { Fieldset } from "@weg-react-ui/form";
import { Box, Flex, Grid } from "@weg-react-ui/layout";

export const ProductSkeleton = () => {
    return (
        <Flex className="flex-1" direction="column">
            <Flex className="flex-1 overflow-auto min-h-0" direction="column">
                <Fieldset legend="Main Data">
                    <Grid size={12} padded>
                        <Grid.Cell span={{ xs: 12, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 8, lg: 6 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 6, lg: 3 }}>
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

                        <Grid.Cell span={12}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>
                    </Grid>
                </Fieldset>

                <Fieldset legend="Price and Stock">
                    <Grid size={12} padded>
                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>
                    </Grid>
                </Fieldset>

                <Fieldset legend="Dimensions">
                    <Grid size={12} padded>
                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>
                    </Grid>
                </Fieldset>

                <Fieldset legend="Logistics and Policies">
                    <Grid size={12} padded>
                        <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 6, lg: 4 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>
                    </Grid>
                </Fieldset>

                <Fieldset legend="Reviews">
                    <Flex direction="column" gap="small" padded>
                        <Box>
                            <Flex direction="column" padded gap="tiny">
                                <Skeleton.Rectangle length="short" />
                                <Skeleton.Rectangle length="long" />
                                <Skeleton.Rectangle className="h-24" length="full" />
                            </Flex>
                        </Box>
                    </Flex>
                </Fieldset>

                <Fieldset legend="Codes (optional)">
                    <Grid size={12} padded>
                        <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>

                        <Grid.Cell span={{ xs: 12, md: 6, lg: 6 }}>
                            <Flex direction="column" gap="tiny">
                                <Skeleton.Rectangle className="h-4" length="short" />
                                <Skeleton.Rectangle length="full" />
                            </Flex>
                        </Grid.Cell>
                    </Grid>
                </Fieldset>
            </Flex>
        </Flex>
    );
};
