"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Calendar, CheckCircle2, Clock } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  isRecurring: boolean;
  recurrenceRule: string | null;
  assignments: Array<{ user: { id: string; name: string } }>;
  lead?: { leadCode: string; customerName: string } | null;
}

export function TasksWorkspace({ canAssignOthers = true }: { canAssignOthers?: boolean }) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [view, setView] = useState<"board" | "calendar">("board");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
    dueDate: "",
    isRecurring: false,
    recurrenceRule: "WEEKLY",
    assigneeId: "",
  });

  async function load() {
    const [tRes, sRes] = await Promise.all([
      fetch("/api/tasks"),
      canAssignOthers ? fetch("/api/staff") : Promise.resolve(null),
    ]);
    if (tRes.ok) {
      const td = await tRes.json();
      setTasks(td.tasks || []);
    }
    if (sRes && sRes.ok) {
      const sd = await sRes.json();
      setStaff(sd.staff || []);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        description: form.description,
        priority: form.priority,
        dueDate: form.dueDate || null,
        isRecurring: form.isRecurring,
        recurrenceRule: form.isRecurring ? form.recurrenceRule : null,
        assigneeIds: form.assigneeId ? [form.assigneeId] : [],
      }),
    });
    if (res.ok) {
      toast.success("Task created");
      setOpen(false);
      setForm({
        title: "",
        description: "",
        priority: "MEDIUM",
        dueDate: "",
        isRecurring: false,
        recurrenceRule: "WEEKLY",
        assigneeId: "",
      });
      load();
    } else {
      toast.error("Failed to create task");
    }
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
      toast.success(`Task marked ${status.replaceAll("_", " ")}`);
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const dueToday = tasks.filter(
    (t) => t.dueDate && t.dueDate.slice(0, 10) <= todayStr && t.status !== "COMPLETED"
  );

  // Group by date for calendar overview
  const groupedByDate = tasks.reduce<Record<string, TaskItem[]>>((acc, t) => {
    const key = t.dueDate ? t.dueDate.slice(0, 10) : "Unscheduled";
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Tasks &amp; Follow-Up Reminders
          </h1>
          <p className="text-sm text-slate-500">
            Daily priorities, recurring tasks, and automated CRM follow-ups.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={view === "board" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("board")}
          >
            Status Board
          </Button>
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("calendar")}
          >
            <Calendar className="h-4 w-4" /> Calendar View
          </Button>
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> New Task
          </Button>
        </div>
      </div>

      {/* Daily Overview Strip */}
      <Card className="border-amber-200 bg-amber-50/50">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <Clock className="h-4 w-4 text-amber-600" />
            Daily Overview: {dueToday.length} task(s) due today or overdue
          </div>
          <div className="text-xs text-slate-600">
            Completed: {tasks.filter((t) => t.status === "COMPLETED").length} /{" "}
            {tasks.length}
          </div>
        </CardContent>
      </Card>

      {view === "board" ? (
        <div className="grid gap-4 md:grid-cols-4">
          {["TODO", "IN_PROGRESS", "WAITING", "COMPLETED"].map((status) => {
            const col = tasks.filter((t) => t.status === status);
            return (
              <div
                key={status}
                className="rounded-xl border border-slate-200 bg-slate-100/70 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase text-slate-700">
                    {status.replaceAll("_", " ")}
                  </span>
                  <Badge variant="secondary">{col.length}</Badge>
                </div>

                {col.map((task) => (
                  <Card key={task.id} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={
                          task.priority === "URGENT"
                            ? "destructive"
                            : task.priority === "HIGH"
                            ? "warning"
                            : "default"
                        }
                      >
                        {task.priority}
                      </Badge>
                      {task.isRecurring && (
                        <Badge variant="purple">{task.recurrenceRule}</Badge>
                      )}
                    </div>
                    <div className="font-semibold text-sm text-slate-900">
                      {task.title}
                    </div>
                    {task.description && (
                      <p className="text-xs text-slate-600">{task.description}</p>
                    )}
                    {task.lead && (
                      <div className="text-[11px] font-mono text-blue-600">
                        Lead: {task.lead.leadCode} ({task.lead.customerName})
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t">
                      <span>Due: {formatDate(task.dueDate)}</span>
                      <span>
                        {task.assignments.map((a) => a.user.name).join(", ") || "Self"}
                      </span>
                    </div>
                    <NativeSelect
                      className="h-7 text-xs"
                      value={task.status}
                      onChange={(e) => updateStatus(task.id, e.target.value)}
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="WAITING">Waiting</option>
                      <option value="COMPLETED">Completed</option>
                    </NativeSelect>
                  </Card>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.entries(groupedByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([dateKey, items]) => (
              <Card key={dateKey}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-blue-600" />
                    {dateKey === "Unscheduled" ? "Unscheduled" : formatDate(dateKey)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {items.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border p-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold">{t.title}</div>
                        <div className="text-slate-500">
                          {t.assignments.map((a) => a.user.name).join(", ")}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={t.status === "COMPLETED" ? "success" : "outline"}
                        onClick={() =>
                          updateStatus(
                            t.id,
                            t.status === "COMPLETED" ? "TODO" : "COMPLETED"
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Task / Follow-Up</DialogTitle>
          </DialogHeader>
          <form onSubmit={createTask} className="space-y-3">
            <div className="space-y-1">
              <Label>Task Title *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Priority</Label>
                <NativeSelect
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
            </div>
            {canAssignOthers && staff.length > 0 && (
              <div className="space-y-1">
                <Label>Assign To</Label>
                <NativeSelect
                  value={form.assigneeId}
                  onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
                >
                  <option value="">Myself</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <input
                id="rec"
                type="checkbox"
                checked={form.isRecurring}
                onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })}
              />
              <Label htmlFor="rec">Recurring Task</Label>
              {form.isRecurring && (
                <NativeSelect
                  className="w-32 h-8 text-xs ml-auto"
                  value={form.recurrenceRule}
                  onChange={(e) =>
                    setForm({ ...form, recurrenceRule: e.target.value })
                  }
                >
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                </NativeSelect>
              )}
            </div>
            <DialogFooter>
              <Button type="submit">Create Task</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminTasksPage() {
  return <TasksWorkspace canAssignOthers={true} />;
}
