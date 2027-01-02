export type UserRole = 'student' | 'teacher' | 'parent' | 'admin';

/** Which sign-in page is shown: families, or school staff. */
export type AuthDoor = 'family' | 'staff';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export type ModuleCategory =
  | 'alphabets'
  | 'numbers'
  | 'shapes'
  | 'colours'
  | 'objects'
  | 'daily_life';

export type ActivityType =
  | 'multiple_choice'
  | 'matching'
  | 'identify_object'
  | 'counting'
  | 'sequence';

export type AgeGroup = '5-7' | '8-10' | '11-13' | '14-17' | '18+';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  consent_accepted: boolean;
  consent_updated_at?: string;
  phone?: string | null;
  /** Teachers cannot sign in until an admin approves them. */
  approved?: boolean;
  age_group?: AgeGroup | null;
  // Students only: the parent who must confirm the account by email
  guardian_name?: string | null;
  guardian_email?: string | null;
  guardian_phone?: string | null;
  guardian_relation?: string | null;
  guardian_verified_at?: string | null;
}

export interface GuardianDetails {
  name: string;
  email: string;
  phone: string;
  relation: string;
}

export interface RegistrationInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: Exclude<UserRole, 'admin'>;
  consentAccepted: boolean;
  ageGroup?: AgeGroup;
  guardian?: GuardianDetails;
}

export interface StudentProfile {
  id: string;
  user_id?: string | null;
  login_email?: string;
  name: string;
  avatar: 'owl' | 'bear' | 'bunny' | 'star' | 'fox' | 'panda';
  age_group: AgeGroup;
  learning_level: DifficultyLevel;
  support_notes: string;
  preferred_activities: ModuleCategory[];
  assigned_modules: ModuleCategory[];
  adaptive_enabled: boolean;
  consecutive_correct: number;
  consecutive_incorrect: number;
  streak_days: number;
  teacher_id: string | null;
  parent_id?: string | null;
  caregiver_contact?: string;
  is_demo?: boolean;
  created_at: string;
}

export interface DailyStep {
  stepNumber: number;
  title: string;
  instruction: string;
  visualKey: string;
  audioText: string;
}

export interface LessonContent {
  primaryLabel: string;
  secondaryLabel?: string;
  exampleWord?: string;
  oneLineExplanation?: string;
  visualType:
    | 'alphabet'
    | 'number'
    | 'shape'
    | 'colour'
    | 'object'
    | 'daily_life';
  visualKey: string;
  colourHex?: string;
  subCategory?:
    | 'Fruits'
    | 'Vegetables'
    | 'Animals'
    | 'Vehicles'
    | 'Household objects'
    | 'School objects';
  numericValue?: number;
  steps?: DailyStep[];
}

export interface Lesson {
  id: string;
  title: string;
  category: ModuleCategory;
  sub_category?: string;
  description: string;
  difficulty_level: DifficultyLevel;
  lesson_content: LessonContent;
  audio_reference: string;
  image_reference: string;
  is_enabled: boolean;
  order_index: number;
  assigned_to?: string[]; // Optional student IDs if specifically targeted
}

export interface ActivityOption {
  id: string;
  label: string;
  visualKey?: string;
  colourHex?: string;
  numericValue?: number;
  matchPairId?: string;
}

export interface Activity {
  id: string;
  lesson_id: string;
  category: ModuleCategory;
  activity_type: ActivityType;
  question: string;
  audio_prompt: string;
  options: ActivityOption[];
  correct_answer: string | string[]; // option id or ordered list of step ids / pair ids
  hint_text: string;
  difficulty_level: DifficultyLevel;
  is_enabled: boolean;
}

export interface LearningRecord {
  id: string;
  student_id: string;
  lesson_id: string;
  activity_id?: string | null;
  category: ModuleCategory;
  activity_name: string;
  score: number;
  attempts: number;
  correct_count: number;
  incorrect_count: number;
  time_taken: number; // seconds
  completion_status: 'in_progress' | 'completed' | 'needs_practice';
  difficulty_at_attempt: DifficultyLevel;
  completed_at: string;
}

export interface StudentMessage {
  id: string;
  student_id: string;
  author_id: string | null;
  author_name: string;
  author_role: string;
  body: string;
  created_at: string;
}

export interface LearningGoal {
  id: string;
  student_id: string;
  /** Null for a goal in the teacher's own words, which the teacher marks as reached. */
  category: ModuleCategory | null;
  /** Lessons to finish; only with a category. */
  target: number | null;
  title: string;
  /** YYYY-MM-DD */
  due_date: string;
  achieved_at: string | null;
  created_at: string;
}

export interface Reward {
  id: string;
  student_id: string;
  reward_type: 'star' | 'badge' | 'milestone' | 'streak';
  reward_name: string;
  description: string;
  icon_name: string;
  earned_at: string;
}

export interface AccessibilitySettings {
  /** Language of the child's screens and voice. */
  language: 'en' | 'hi' | 'te' | 'kn';
  fontSize: 'normal' | 'large' | 'xlarge';
  theme: 'calm' | 'warm' | 'night' | 'high-contrast';
  /** 2 once this device has been moved to the space look, so a later choice of Day is kept. */
  look?: 2;
  /** Name of the chosen device voice; empty picks the best one. */
  voiceName?: string;
  reducedMotion: boolean;
  audioEnabled: boolean;
  soundEffectsEnabled: boolean;
  speechRate: 'slow' | 'normal';
  backgroundMusicEnabled: boolean;
}

export interface AdaptiveFeedback {
  previousLevel: DifficultyLevel;
  newLevel: DifficultyLevel;
  reason: 'level_up' | 'simplify' | 'extra_support' | 'unchanged';
  message: string;
  recommendRepeatLesson: boolean;
}
