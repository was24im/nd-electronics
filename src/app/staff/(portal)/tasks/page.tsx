import { TasksWorkspace } from "@/app/admin/(portal)/tasks/page";

export default function StaffTasksPage() {
  return <TasksWorkspace canAssignOthers={false} />;
}
