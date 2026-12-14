export type ActivityType =
  | 'project_created'
  | 'photos_uploaded'
  | 'analysis_completed'
  | 'design_generated'
  | 'task_completed'
  | 'expense_added'
  | 'progress_photo_uploaded';

export interface ActivityItem {
  type: ActivityType;
  label: string;
  detail: string;
  at: string;
}

export interface TaskStatusCounts {
  pending: number;
  in_progress: number;
  completed: number;
  total: number;
}
