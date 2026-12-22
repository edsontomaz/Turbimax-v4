import { useField } from "@weg-react-ui/form";
import { Input } from "@weg-react-ui/inputs";

import type { Product, SelectCreatableTagsProps } from "@/types";

export function SelectCreatableTags({
    searchValue,
    setSearchValue,
    setValue,
    getValues,
    disabled = false,
}: SelectCreatableTagsProps) {
    const toSelectOptions = (tags: Array<string> = []) => tags.map((tag) => ({ label: tag, value: tag }));

    const { value: valueTags } = useField();
    const tags = valueTags as Product["tags"];

    return (
        <Input.SelectCreatable
            disabled={disabled}
            isMulti
            clearable
            menuIsOpen={false}
            components={{
                DropdownIndicator: () => null,
            }}
            value={toSelectOptions(tags)}
            onKeyDown={(event) => {
                const { value } = event.target as HTMLInputElement;

                if (!value) return;

                switch (event.key) {
                    case "Enter":
                    case "Tab":
                        setValue("tags", [...getValues("tags"), value]);

                        setSearchValue?.("");

                        event.preventDefault();
                }
            }}
            onChange={(options) => {
                if (!disabled) {
                    setValue(
                        "tags",
                        options.map((tag) => tag.value),
                    );
                }
            }}
            placeholder="Type something and press enter..."
            inputValue={searchValue}
            escapeClearsValue={!disabled}
            onClear={() => setValue("tags", [])}
            onInputChange={(newValue) => setSearchValue?.(newValue)}
        />
    );
}
