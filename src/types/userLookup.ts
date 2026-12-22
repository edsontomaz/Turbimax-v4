import type { UseFormGetValues, UseFormSetValue } from "@weg-react-ui/form";

import type { Todo } from "./todos";

export interface UserLookupProps {
    setValue: UseFormSetValue<Todo>;
    getValues: UseFormGetValues<Todo>;
}
