import { TodoDetailsForm } from "@/components/pages/todos/Details";
import { getTodoById } from "@/services/todos/todos";
import { getUserById } from "@/services/users/users";

export default async function DetailsTodoPage({ params }: { params: Promise<{ todoId: string }> }) {
    const { todoId } = await params;
    const todoData = await getTodoById(Number(todoId));
    const userData = await getUserById(todoData.userId);

    return <TodoDetailsForm todoData={todoData} userData={userData} />;
}
