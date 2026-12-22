import { Button } from "@weg-react-ui/buttons";
import { useField } from "@weg-react-ui/form";
import { ListIcon } from "@weg-react-ui/icons";
import { Input } from "@weg-react-ui/inputs";
import { Lookup, LookupDataTableFetchDataResponse, LookupDataTableProps } from "@weg-react-ui/lookup";
import { type FC } from "react";

import { getUser } from "@/services/users/users";
import type { UserLookupProps } from "@/types/userLookup";
import type { UserOutput } from "@/types/users";

const UserLookup: FC<UserLookupProps> = ({ setValue, getValues }) => {
    const field = useField();
    const user = getValues("user");

    const fetchUsers: LookupDataTableProps["onFetchData"] = async ({
        currentPage,
        pageSize,
        search,
    }): Promise<LookupDataTableFetchDataResponse> => {
        const skip = currentPage * pageSize;
        const result = await getUser({
            limit: pageSize,
            skip,
            search,
        });
        return {
            rows: result.users,
            count: result.total,
        };
    };

    return (
        <Lookup dialogSize="full">
            <Input.Group
                headless
                endElement={
                    <Lookup.Trigger>
                        <Button
                            className="text-neutral !rounded-l-none ring-0 focus:ring-0 focus:ring-offset-0 focus:ring-transparent"
                            variant="ghost"
                            tabIndex={-1}
                            icon={ListIcon}
                        />
                    </Lookup.Trigger>
                }
            >
                <Input.Text
                    name={field.name}
                    placeholder="Select a user"
                    clearable={!!user?.id}
                    onClear={() => {
                        setValue("userId", 0);
                        setValue("user", undefined);
                    }}
                    value={user?.username || ""}
                    input={{ readOnly: true }}
                />
            </Input.Group>
            <Lookup.Content>
                <Lookup.Header>
                    <Lookup.Title>Select a User</Lookup.Title>
                </Lookup.Header>
                <Lookup.Body>
                    <Lookup.Search />
                    <Lookup.DataTable
                        defaultColDef={{ flex: 1 }}
                        selectionType="singleRow"
                        columnDefs={[
                            { headerName: "First Name", field: "firstName", type: "text" },
                            { headerName: "Last Name", field: "lastName", type: "text" },
                            { headerName: "Username", field: "username", type: "text" },
                            { headerName: "Email", field: "email", type: "text" },
                        ]}
                        onFetchData={fetchUsers}
                        onFetchDataError={(error) => {
                            console.error(error);
                        }}
                        onSelect={(row) => {
                            const selectedUser = row[0] as UserOutput;
                            field.onChange(selectedUser.id);
                            setValue("user", selectedUser);
                        }}
                        closeOnSelect
                    />
                </Lookup.Body>
            </Lookup.Content>
        </Lookup>
    );
};

export { UserLookup };
