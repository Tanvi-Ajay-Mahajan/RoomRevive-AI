export type RoomType =
  | 'bedroom'
  | 'living_room'
  | 'kitchen'
  | 'bathroom'
  | 'study_room'
  | 'other';

export type MeasurementUnit = 'm' | 'ft';

export type StylePreference =
  | 'modern'
  | 'minimalist'
  | 'traditional'
  | 'scandinavian'
  | 'industrial'
  | 'bohemian'
  | 'custom';

export type DiyExperience = 'beginner' | 'intermediate' | 'advanced';

export type RenovationPriority =
  | 'appearance'
  | 'storage'
  | 'lighting'
  | 'comfort'
  | 'complete_makeover';

export type ProjectStatus = 'planning' | 'in_progress' | 'completed';

export interface Project {
  id: string;
  user_id: string;
  name: string;
  room_type: RoomType;
  length: number;
  width: number;
  height: number;
  unit: MeasurementUnit;
  location: string | null;
  budget: number;
  style: StylePreference;
  diy_experience: DiyExperience;
  priority: RenovationPriority;
  notes: string | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface RoomImage {
  id: string;
  project_id: string;
  user_id: string;
  storage_path: string;
  angle_label: string | null;
  created_at: string;
}

export interface ProjectDraft {
  name: string;
  room_type: RoomType;
  length: string;
  width: string;
  height: string;
  unit: MeasurementUnit;
  location: string;
  budget: string;
  style: StylePreference;
  diy_experience: DiyExperience;
  priority: RenovationPriority;
  notes: string;
}
