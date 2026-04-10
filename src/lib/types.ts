export type WorkoutCategory = 'cardio' | 'strength' | 'mobility' | 'home';
export type UserMood = 'firedUp' | 'steady' | 'cozy' | 'playful' | 'proud';
export type InteractionType = 'like' | 'comment' | 'nudge' | 'celebrate' | 'confirm';
export type IslandWeather = 'cloudy' | 'breezy' | 'sunny';
export type AppMode = 'demo' | 'cloud';
export type SyncStatus = 'demo' | 'idle' | 'syncing' | 'synced' | 'error';
export type DailyQuestKey = 'move20' | 'sendCheer' | 'ritual';

export interface UserProfile {
  id: string;
  nickname: string;
  accent: string;
  joined: boolean;
}

export interface Goal {
  id: string;
  title: string;
  detail: string;
  progress: number;
  target: number;
  accent: string;
}

export interface CoupleSettings {
  weeklyWorkoutGoalEach: number;
  dailyStepGoal: number;
  pendingPartnerName: string;
}

export interface WorkoutTemplate {
  id: string;
  title: string;
  category: WorkoutCategory;
  durationMin: number;
  energyReward: number;
  symbol: string;
}

export interface WorkoutCheckIn {
  id: string;
  userId: string;
  templateId: string;
  templateTitle: string;
  durationMin: number;
  calories: number;
  steps: number;
  note: string;
  mood: UserMood;
  createdAt: string;
  photoUrl: string | null;
  photoPath: string | null;
}

export interface Interaction {
  id: string;
  fromUserId: string;
  toUserId: string;
  type: InteractionType;
  content: string;
  createdAt: string;
}

export interface QuestCompletion {
  id: string;
  userId: string;
  questKey: DailyQuestKey;
  completedOn: string;
  createdAt: string;
}

export interface IslandState {
  level: number;
  currentEnergy: number;
  nextLevelEnergy: number;
  weather: IslandWeather;
  companionMood: string;
  unlockedDecorations: string[];
}

export interface DailyQuest {
  id: string;
  key: DailyQuestKey;
  title: string;
  subtitle: string;
  energyReward: number;
  isCompleted: boolean;
  manual: boolean;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  subtitle: string;
  requiredCount: number;
  completedCount: number;
  rewardTitle: string;
}

export interface WeeklyReport {
  totalSessions: number;
  teamCompletionRate: number;
  currentStreak: number;
  bestDayLabel: string;
  summary: string;
}

export interface ReminderSettings {
  partnerAlerts: boolean;
  weeklySummary: boolean;
  browserNotifications: boolean;
  dailyReminder: boolean;
  reminderHour: number;
  reminderMinute: number;
  timezone: string;
}

export interface AppState {
  appMode: AppMode;
  coupleId: string;
  currentUser: UserProfile;
  partner: UserProfile;
  partnerJoined: boolean;
  coupleCode: string;
  createdAt: string;
  coupleSettings: CoupleSettings;
  goals: Goal[];
  templates: WorkoutTemplate[];
  checkIns: WorkoutCheckIn[];
  interactions: Interaction[];
  questCompletions: QuestCompletion[];
  island: IslandState;
  dailyQuests: DailyQuest[];
  weeklyChallenge: WeeklyChallenge;
  weeklyReport: WeeklyReport;
  reminderSettings: ReminderSettings;
}

export interface SetupInput {
  yourName: string;
  partnerName: string;
  weeklyWorkoutGoal: number;
  dailyStepGoal: number;
  timezone?: string;
}

export interface CreateCoupleInput {
  nickname: string;
  partnerName: string;
  weeklyWorkoutGoal: number;
  dailyStepGoal: number;
  timezone: string;
}

export interface JoinCoupleInput {
  nickname: string;
  inviteCode: string;
  timezone: string;
}

export interface CheckInDraft {
  templateId: string;
  durationMin: number;
  calories: number;
  steps: number;
  note: string;
  mood: UserMood;
  photoUrl?: string | null;
  photoPath?: string | null;
}