"use client";

import { Skeleton } from "@weg-react-ui/feedback";
import { EditIcon, HomeIcon, ListCheckIcon } from "@weg-react-ui/icons";
import { useParams } from "next/navigation";

import { PageLayout } from "@/components/application/PageLayout";

import { TodoSkeleton } from "./TodoSkeleton";

export const TodoEditSkeleton = () => {
    const { todoId } = useParams();

    return (
        <PageLayout
            title="Editing Todo"
            subtitle="Update todo information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/todos", icon: ListCheckIcon, label: "Todos" },
                { url: `/todos/${todoId}/edit`, icon: EditIcon, label: "Editing Todo" },
            ]}
            actions={
                <>
                    <Skeleton.Rectangle className="w-24" />
                    <Skeleton.Rectangle className="w-24" />
                    <Skeleton.Rectangle className="w-24" />
                </>
            }
        >
            <TodoSkeleton />
        </PageLayout>
    );
};
