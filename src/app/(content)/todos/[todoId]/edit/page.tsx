import { TodoEditForm } from "@/components/pages/todos/Edit";
import { getTodoById } from "@/services/todos/todos";
import { getUserById } from "@/services/users/users";

export default async function EditTodoPage({ params }: { params: Promise<{ todoId: string }> }) {
    const { todoId } = await params;
    const todoData = await getTodoById(Number(todoId));
    const userData = await getUserById(todoData.userId);

    return <TodoEditForm todoData={todoData} userData={userData} />;
}
