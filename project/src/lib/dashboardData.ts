import { supabase } from '@/lib/supabase';
import type { Project, RoomImage } from '@/lib/types';
import type { ActivityItem, TaskStatusCounts } from '@/lib/dashboardTypes';

export interface ExpenseRow {
  id: string;
  project_id: string;
  name: string;
  category: string;
  amount: string | number;
  spent_on: string;
  notes: string | null;
  created_at: string;
}

export interface TaskRow {
  id: string;
  project_id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'completed';
  completed_at: string | null;
  created_at: string;
}

export interface DashboardData {
  projects: Project[];
  firstPhotoByProject: Record<string, RoomImage>;
  expenses: ExpenseRow[];
  tasks: TaskRow[];
  activity: ActivityItem[];
  taskCounts: TaskStatusCounts;
}

async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  const urls: Record<string, string> = {};
  await Promise.all(
    paths.map(async (p) => {
      const { data, error } = await supabase.storage
        .from('room-photos')
        .createSignedUrl(p, 3600);
      if (!error && data?.signedUrl) urls[p] = data.signedUrl;
    })
  );
  return urls;
}

export async function loadDashboardData(
  userId: string
): Promise<DashboardData> {
  const [projectsRes, imagesRes, expensesRes, tasksRes] = await Promise.all([
    supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase
      .from('room_images')
      .select('*')
      .order('created_at', { ascending: true }),
    supabase.from('expenses').select('*').order('created_at', { ascending: false }),
    supabase
      .from('renovation_tasks')
      .select('id, project_id, title, status, completed_at, created_at')
      .order('created_at', { ascending: false }),
  ]);

  if (projectsRes.error) throw projectsRes.error;
  if (imagesRes.error) throw imagesRes.error;
  if (expensesRes.error) throw expensesRes.error;
  if (tasksRes.error) throw tasksRes.error;

  const projects = (projectsRes.data ?? []) as Project[];
  const images = (imagesRes.data ?? []) as RoomImage[];
  const expenses = (expensesRes.data ?? []) as ExpenseRow[];
  const tasks = (tasksRes.data ?? []) as TaskRow[];

  const ownedProjectIds = new Set(projects.map((p) => p.id));

  const firstPhotoByProject: Record<string, RoomImage> = {};
  for (const img of images) {
    if (!ownedProjectIds.has(img.project_id)) continue;
    if (!firstPhotoByProject[img.project_id]) firstPhotoByProject[img.project_id] = img;
  }

  const paths = Object.values(firstPhotoByProject).map((i) => i.storage_path);
  const urls = await signedUrls(paths);

  const activity: ActivityItem[] = [];
  const projectNames = new Map(projects.map((p) => [p.id, p.name]));

  for (const p of projects) {
    activity.push({
      type: 'project_created',
      label: 'Project created',
      detail: p.name,
      at: p.created_at,
    });
  }
  for (const img of images) {
    if (!ownedProjectIds.has(img.project_id)) continue;
    activity.push({
      type: 'photos_uploaded',
      label: 'Room photograph uploaded',
      detail: projectNames.get(img.project_id) ?? '',
      at: img.created_at,
    });
  }
  for (const t of tasks) {
    if (t.status === 'completed' && t.completed_at) {
      activity.push({
        type: 'task_completed',
        label: 'Renovation task completed',
        detail: t.title,
        at: t.completed_at,
      });
    }
  }
  for (const e of expenses) {
    if (!ownedProjectIds.has(e.project_id)) continue;
    activity.push({
      type: 'expense_added',
      label: 'Expense added',
      detail: `${e.name} (${new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(Number(e.amount))})`,
      at: e.created_at,
    });
  }

  activity.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const taskCounts: TaskStatusCounts = {
    pending: tasks.filter((t) => t.status === 'pending').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    total: tasks.length,
  };

  return {
    projects,
    firstPhotoByProject,
    expenses,
    tasks,
    activity: activity.slice(0, 12),
    taskCounts,
  };
}

export async function photoUrlMap(
  imagesByProject: Record<string, RoomImage>
): Promise<Record<string, string>> {
  const paths = Object.values(imagesByProject).map((i) => i.storage_path);
  return signedUrls(paths);
}
