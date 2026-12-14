export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const ROOM_TYPE_LABELS: Record<string, string> = {
  bedroom: 'Bedroom',
  living_room: 'Living Room',
  kitchen: 'Kitchen',
  bathroom: 'Bathroom',
  study_room: 'Study Room',
  other: 'Other',
};

export const STYLE_LABELS: Record<string, string> = {
  modern: 'Modern',
  minimalist: 'Minimalist',
  traditional: 'Traditional',
  scandinavian: 'Scandinavian',
  industrial: 'Industrial',
  bohemian: 'Bohemian',
  custom: 'Custom',
};

export const PRIORITY_LABELS: Record<string, string> = {
  appearance: 'Appearance',
  storage: 'Storage',
  lighting: 'Lighting',
  comfort: 'Comfort',
  complete_makeover: 'Complete Makeover',
};

export const STATUS_LABELS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export const EXPERIENCE_LABELS: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};
