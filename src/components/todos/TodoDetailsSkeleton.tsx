"use client";

import { Skeleton } from "@weg-react-ui/feedback";
import { HomeIcon, ListCheckIcon, SearchIcon } from "@weg-react-ui/icons";
import { useParams } from "next/navigation";

import { PageLayout } from "@/components/application/PageLayout";

import { TodoSkeleton } from "./TodoSkeleton";

export const TodoDetailsSkeleton = () => {
    const { todoId } = useParams();

    return (
        <PageLayout
            title="Todo Details"
            subtitle="View todo information"
            breadcrumb={[
                { url: "/", icon: HomeIcon, label: "Home" },
                { url: "/todos", icon: ListCheckIcon, label: "Todos" },
                { url: `/todos/${todoId}/details`, icon: SearchIcon, label: "Todo Details" },
            ]}
            actions={
                <>
                    <Skeleton.Rectangle className="w-24" />
                    <Skeleton.Rectangle className="w-24" />
                </>
            }
        >
            <TodoSkeleton />
        </PageLayout>
    );
};
