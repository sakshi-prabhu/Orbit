"use server";
// Server actions for the Tasks page. Each one:
//   1. finds out who is logged in (never trusting an id sent by the browser),
//   2. calls the data layer in src/lib/data/tasks.js,
//   3. calls updateTag() so the page re-renders with fresh data straight away.
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createTask, deleteTask, tasksTag, updateTask } from "@/lib/data/tasks";

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

// Used by the "add task" form (through useActionState, hence prevState).
export async function addTask(prevState, formData) {
  const userId = await currentUserId();
  const result = await createTask(userId, {
    title: formData.get("title"),
    priority: formData.get("priority"),
    dueDate: formData.get("dueDate"),
    remindTime: formData.get("remindTime") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (result.errors) return { errors: result.errors };

  updateTag(tasksTag(userId));
  return { ok: true };
}

// Called directly from the checkbox: setTaskDone(id, true).
// The arguments come from the browser, so the data layer checks both of them.
export async function setTaskDone(taskId, done) {
  const userId = await currentUserId();
  const result = await updateTask(userId, taskId, { done });
  updateTag(tasksTag(userId));
  return result;
}

// editTask(id, { title?, notes?, priority?, dueDate?, remindTime? }): only the fields that changed.
// dueDate "" removes the due day, remindTime "" the notification time. Returns { ok }, { errors } or { notFound }.
export async function editTask(taskId, changes) {
  const userId = await currentUserId();
  // Keep only the fields this form can change (`done` has its own action),
  // and leave out missing ones, so they aren't overwritten with nothing.
  const allowed = {};
  for (const key of ["title", "notes", "priority", "dueDate", "remindTime"]) {
    if (changes?.[key] !== undefined) allowed[key] = changes[key];
  }
  const result = await updateTask(userId, taskId, allowed);
  updateTag(tasksTag(userId));
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { notFound: true };
  return { ok: true };
}

export async function removeTask(taskId) {
  const userId = await currentUserId();
  const result = await deleteTask(userId, taskId);
  updateTag(tasksTag(userId));
  return result;
}
