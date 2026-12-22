import { InboxIcon } from "@weg-react-ui/icons";
import { Flex } from "@weg-react-ui/layout";
import { Text, Title } from "@weg-react-ui/typography";

export function NoRowsOverlayComponent({ hasFilter = true }) {
    return (
        <Flex direction="column" justify="center" alignItems="center" padded gap="tiny">
            <InboxIcon className="w-10 h-10 mb-1" />
            <Title size="sm">No data found</Title>
            {hasFilter && <Text size="xs">Please check your filters.</Text>}
        </Flex>
    );
}
