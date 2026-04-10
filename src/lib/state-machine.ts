import { toDateKey } from './helpers';
import type {
  AppState,
  CheckInDraft,
  DailyQuest,
  Goal,
  Interaction,
  InteractionType,
  IslandState,
  QuestCompletion,
  ReminderSettings,
  SetupInput,
  WeeklyChallenge,
  WeeklyReport,
  WorkoutCheckIn,
  WorkoutTemplate,
} from './types';

const ENERGY_PER_LEVEL = 120;

export function createSeedState(input: SetupInput): AppState {
  const currentUserId = crypto.randomUUID();
  const partnerId = crypto.randomUUID();
  const templates = defaultTemplates();
  const now = new Date();

  const checkIns: WorkoutCheckIn[] = [
    {
      id: crypto.randomUUID(),
      userId: currentUserId,
      templateId: templates[0].id,
      templateTitle: templates[0].title,
      durationMin: 28,
      calories: 210,
      steps: 3200,
      note: '前半段有点提不起劲，但想到今晚会被你看到，还是认真跑完了。',
      mood: 'steady',
      createdAt: daysAgoISO(2),
      photoUrl: null,
      photoPath: null,
    },
    {
      id: crypto.randomUUID(),
      userId: partnerId,
      templateId: templates[1].id,
      templateTitle: templates[1].title,
      durationMin: 34,
      calories: 248,
      steps: 4100,
      note: '腿已经废了，但为了早点解锁双人秋千，值。',
      mood: 'proud',
      createdAt: daysAgoISO(2),
      photoUrl: null,
      photoPath: null,
    },
    {
      id: crypto.randomUUID(),
      userId: currentUserId,
      templateId: templates[2].id,
      templateTitle: templates[2].title,
      durationMin: 22,
      calories: 158,
      steps: 2600,
      note: '忙完一天，拿这二十分钟把自己和心情都拉回来。',
      mood: 'cozy',
      createdAt: daysAgoISO(1),
      photoUrl: null,
      photoPath: null,
    },
  ];

  const interactions: Interaction[] = [
    {
      id: crypto.randomUUID(),
      fromUserId: partnerId,
      toUserId: currentUserId,
      type: 'comment',
      content: '你刚那条打卡很漂亮，今晚把小岛继续点亮吧。',
      createdAt: daysAgoISO(1),
    },
  ];

  const state: AppState = {
    appMode: 'demo',
    coupleId: crypto.randomUUID(),
    currentUser: {
      id: currentUserId,
      nickname: input.yourName.trim(),
      accent: '#F48D7A',
      joined: true,
    },
    partner: {
      id: partnerId,
      nickname: input.partnerName.trim(),
      accent: '#5CB8D7',
      joined: true,
    },
    partnerJoined: true,
    coupleCode: makeInviteCode(),
    createdAt: now.toISOString(),
    coupleSettings: {
      weeklyWorkoutGoalEach: Math.max(2, Math.round(input.weeklyWorkoutGoal)),
      dailyStepGoal: Math.max(1000, Math.round(input.dailyStepGoal)),
      pendingPartnerName: input.partnerName.trim(),
    },
    goals: [],
    templates,
    checkIns,
    interactions,
    questCompletions: [],
    island: emptyIslandState(),
    dailyQuests: [],
    weeklyChallenge: emptyWeeklyChallenge(),
    weeklyReport: emptyWeeklyReport(),
    reminderSettings: {
      partnerAlerts: true,
      weeklySummary: true,
      browserNotifications: false,
      dailyReminder: true,
      reminderHour: 20,
      reminderMinute: 30,
      timezone: input.timezone?.trim() || 'Asia/Shanghai',
    },
  };

  return refreshState(state);
}

export function refreshState(state: AppState): AppState {
  const dailyQuests = refreshDailyQuests(state);
  const goals = refreshGoals(state);
  const weeklyChallenge = refreshWeeklyChallenge(state);
  const baseState = {
    ...state,
    dailyQuests,
    goals,
    weeklyChallenge,
  };
  const island = refreshIsland(baseState);
  const weeklyReport = refreshWeeklyReport({
    ...baseState,
    island,
  });

  return {
    ...baseState,
    island,
    weeklyReport,
  };
}

export function submitCheckIn(state: AppState, draft: CheckInDraft): AppState {
  const template = state.templates.find((item) => item.id === draft.templateId) ?? state.templates[0];

  const checkIn: WorkoutCheckIn = {
    id: crypto.randomUUID(),
    userId: state.currentUser.id,
    templateId: template.id,
    templateTitle: template.title,
    durationMin: Math.max(5, Math.round(draft.durationMin)),
    calories: Math.max(0, Math.round(draft.calories)),
    steps: Math.max(0, Math.round(draft.steps)),
    note: draft.note.trim(),
    mood: draft.mood,
    createdAt: new Date().toISOString(),
    photoUrl: draft.photoUrl ?? null,
    photoPath: draft.photoPath ?? null,
  };

  return refreshState({
    ...state,
    checkIns: [...state.checkIns, checkIn],
  });
}

export function sendInteraction(state: AppState, type: InteractionType, content: string): AppState {
  const interaction: Interaction = {
    id: crypto.randomUUID(),
    fromUserId: state.currentUser.id,
    toUserId: state.partner.id,
    type,
    content: content.trim() || fallbackInteractionCopy(type),
    createdAt: new Date().toISOString(),
  };

  return refreshState({
    ...state,
    interactions: [...state.interactions, interaction],
  });
}

export function completeQuest(state: AppState, questKey: DailyQuest['key']): AppState {
  const completedOn = toDateKey(new Date());
  const exists = state.questCompletions.some(
    (completion) =>
      completion.userId === state.currentUser.id &&
      completion.questKey === questKey &&
      completion.completedOn === completedOn,
  );

  if (exists) {
    return refreshState(state);
  }

  const completion: QuestCompletion = {
    id: crypto.randomUUID(),
    userId: state.currentUser.id,
    questKey,
    completedOn,
    createdAt: new Date().toISOString(),
  };

  return refreshState({
    ...state,
    questCompletions: [...state.questCompletions, completion],
  });
}

export function simulatePartnerCheckIn(state: AppState): AppState {
  const template = state.templates[Math.floor(Math.random() * state.templates.length)] ?? state.templates[0];

  const checkIn: WorkoutCheckIn = {
    id: crypto.randomUUID(),
    userId: state.partner.id,
    templateId: template.id,
    templateTitle: template.title,
    durationMin: template.durationMin,
    calories: randomNumber(150, 280),
    steps: randomNumber(1900, 5200),
    note: '今天也完成啦，晚上一起去贝壳灯串下面汇合。',
    mood: randomMood(),
    createdAt: new Date().toISOString(),
    photoUrl: null,
    photoPath: null,
  };

  const interaction: Interaction = {
    id: crypto.randomUUID(),
    fromUserId: state.partner.id,
    toUserId: state.currentUser.id,
    type: 'celebrate',
    content: '我也完成啦，今天算双向发光。',
    createdAt: new Date().toISOString(),
  };

  return refreshState({
    ...state,
    checkIns: [...state.checkIns, checkIn],
    interactions: [...state.interactions, interaction],
  });
}

export function updateReminderSettings(state: AppState, patch: Partial<ReminderSettings>): AppState {
  return refreshState({
    ...state,
    reminderSettings: {
      ...state.reminderSettings,
      ...patch,
    },
  });
}

function refreshDailyQuests(state: AppState): DailyQuest[] {
  const todayKey = toDateKey(new Date());
  const todayMinutes = getMinutesToday(state, state.currentUser.id);
  const sentCheerToday = state.interactions.some(
    (interaction) =>
      interaction.fromUserId === state.currentUser.id && sameDay(interaction.createdAt, new Date().toISOString()),
  );
  const ritualDone = state.questCompletions.some(
    (completion) =>
      completion.userId === state.currentUser.id &&
      completion.questKey === 'ritual' &&
      completion.completedOn === todayKey,
  );

  return [
    {
      id: 'quest-move20',
      key: 'move20',
      title: '活动 20 分钟',
      subtitle: '只要认真动起来，什么运动都算。',
      energyReward: 18,
      isCompleted: todayMinutes >= 20,
      manual: false,
    },
    {
      id: 'quest-sendCheer',
      key: 'sendCheer',
      title: '发一句贴贴鼓励',
      subtitle: '今天给对方发一次提醒或夸夸。',
      energyReward: 10,
      isCompleted: sentCheerToday,
      manual: false,
    },
    {
      id: 'quest-ritual',
      key: 'ritual',
      title: '完成收尾仪式',
      subtitle: '一起拉伸、散步或互道晚安后，手动勾一下。',
      energyReward: 16,
      isCompleted: ritualDone,
      manual: true,
    },
  ];
}

function refreshGoals(state: AppState): Goal[] {
  const weeklyCheckIns = getCurrentWeekCheckIns(state);
  const teamCount = weeklyCheckIns.length;
  const yourStepsToday = state.checkIns
    .filter((checkIn) => checkIn.userId === state.currentUser.id && sameDay(checkIn.createdAt, new Date().toISOString()))
    .reduce((sum, checkIn) => sum + checkIn.steps, 0);

  const duoDays = new Set(
    weeklyCheckIns
      .filter((checkIn) => {
        const day = startOfDay(checkIn.createdAt);
        return (
          state.checkIns.some(
            (candidate) => candidate.userId === state.currentUser.id && startOfDay(candidate.createdAt) === day,
          ) &&
          state.checkIns.some(
            (candidate) => candidate.userId === state.partner.id && startOfDay(candidate.createdAt) === day,
          )
        );
      })
      .map((checkIn) => startOfDay(checkIn.createdAt)),
  ).size;

  return [
    {
      id: 'goal-team-workouts',
      title: '双人打卡',
      detail: '本周合计',
      progress: teamCount,
      target: Math.max(state.coupleSettings.weeklyWorkoutGoalEach * 2, 2),
      accent: 'var(--coral)',
    },
    {
      id: 'goal-your-steps',
      title: '今天步数',
      detail: `${state.currentUser.nickname} 今日`,
      progress: yourStepsToday,
      target: Math.max(state.coupleSettings.dailyStepGoal, 1000),
      accent: 'var(--ocean)',
    },
    {
      id: 'goal-duo-days',
      title: '双人同频日',
      detail: '本周一起亮灯',
      progress: duoDays,
      target: 3,
      accent: 'var(--moss)',
    },
  ];
}

function refreshWeeklyChallenge(state: AppState): WeeklyChallenge {
  return {
    id: 'weekly-tide-meter',
    title: '把海潮刻度灌满',
    subtitle: '本周累计完成 8 次打卡，解锁「珊瑚双人秋千」。',
    requiredCount: 8,
    completedCount: getCurrentWeekCheckIns(state).length,
    rewardTitle: '珊瑚双人秋千',
  };
}

function refreshIsland(state: AppState): IslandState {
  const totalEnergy =
    40 +
    state.checkIns.reduce((sum, checkIn) => {
      const reward = state.templates.find((template) => template.id === checkIn.templateId)?.energyReward ?? 18;
      return sum + reward;
    }, 0) +
    state.dailyQuests
      .filter((quest) => quest.isCompleted)
      .reduce((sum, quest) => sum + quest.energyReward, 0);

  const youDone = hasCompletedToday(state, state.currentUser.id);
  const partnerDone = hasCompletedToday(state, state.partner.id);
  const level = Math.max(1, Math.floor(totalEnergy / ENERGY_PER_LEVEL) + 1);
  const currentEnergy = totalEnergy % ENERGY_PER_LEVEL;

  return {
    level,
    currentEnergy,
    nextLevelEnergy: ENERGY_PER_LEVEL,
    weather: youDone && partnerDone ? 'sunny' : youDone || partnerDone ? 'breezy' : 'cloudy',
    companionMood: youDone && partnerDone ? 'glowing' : youDone || partnerDone ? 'hopeful' : 'waiting',
    unlockedDecorations: unlockedDecorations(level),
  };
}

function refreshWeeklyReport(state: AppState): WeeklyReport {
  const weeklyCheckIns = getCurrentWeekCheckIns(state);
  const target = Math.max(state.goals[0]?.target ?? 1, 1);
  const bestDayLabel = getBestDayLabel(weeklyCheckIns);
  const streak = getCurrentStreak(state);
  const duoDays = state.goals[2]?.progress ?? 0;

  return {
    totalSessions: weeklyCheckIns.length,
    teamCompletionRate: Math.min(weeklyCheckIns.length / target, 1),
    currentStreak: streak,
    bestDayLabel,
    summary: `本周共 ${weeklyCheckIns.length} 次打卡，完成 ${duoDays} 个双人同频日，小岛升到 Lv.${state.island.level}。`,
  };
}

function defaultTemplates(): WorkoutTemplate[] {
  return [
    {
      id: crypto.randomUUID(),
      title: '晨光慢跑',
      category: 'cardio',
      durationMin: 25,
      energyReward: 22,
      symbol: '跑',
    },
    {
      id: crypto.randomUUID(),
      title: '客厅燃脂',
      category: 'strength',
      durationMin: 35,
      energyReward: 28,
      symbol: '燃',
    },
    {
      id: crypto.randomUUID(),
      title: '晚安拉伸',
      category: 'mobility',
      durationMin: 20,
      energyReward: 16,
      symbol: '柔',
    },
    {
      id: crypto.randomUUID(),
      title: '双曲连跳',
      category: 'home',
      durationMin: 15,
      energyReward: 14,
      symbol: '跳',
    },
  ];
}

function unlockedDecorations(level: number): string[] {
  if (level >= 4) {
    return ['贝壳灯串', '珊瑚双人秋千', '月光风筝'];
  }
  if (level === 3) {
    return ['贝壳灯串', '珊瑚双人秋千'];
  }
  if (level === 2) {
    return ['贝壳灯串'];
  }
  return [];
}

function emptyIslandState(): IslandState {
  return {
    level: 1,
    currentEnergy: 0,
    nextLevelEnergy: ENERGY_PER_LEVEL,
    weather: 'cloudy',
    companionMood: 'waiting',
    unlockedDecorations: [],
  };
}

function emptyWeeklyChallenge(): WeeklyChallenge {
  return {
    id: 'weekly-tide-meter',
    title: '把海潮刻度灌满',
    subtitle: '本周累计完成 8 次打卡，解锁「珊瑚双人秋千」。',
    requiredCount: 8,
    completedCount: 0,
    rewardTitle: '珊瑚双人秋千',
  };
}

function emptyWeeklyReport(): WeeklyReport {
  return {
    totalSessions: 0,
    teamCompletionRate: 0,
    currentStreak: 0,
    bestDayLabel: '还没有高光日',
    summary: '这周还没留下打卡，先点亮今晚吧。',
  };
}

function getCurrentWeekCheckIns(state: AppState): WorkoutCheckIn[] {
  const today = new Date();
  const firstDayOffset = (today.getDay() + 6) % 7;
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - firstDayOffset);
  weekStart.setHours(0, 0, 0, 0);

  return state.checkIns.filter((checkIn) => new Date(checkIn.createdAt) >= weekStart);
}

function getCurrentStreak(state: AppState): number {
  const completedDays = new Set(state.checkIns.map((checkIn) => startOfDay(checkIn.createdAt)));
  let streak = 0;
  let cursor = startOfDay(new Date().toISOString());

  while (completedDays.has(cursor)) {
    streak += 1;
    const previous = new Date(cursor);
    previous.setDate(previous.getDate() - 1);
    cursor = startOfDay(previous.toISOString());
  }

  return streak;
}

function getBestDayLabel(checkIns: WorkoutCheckIn[]): string {
  if (checkIns.length === 0) {
    return '还没有高光日';
  }

  const totals = new Map<string, number>();
  for (const checkIn of checkIns) {
    const key = startOfDay(checkIn.createdAt);
    totals.set(key, (totals.get(key) ?? 0) + checkIn.durationMin);
  }

  let bestKey = '';
  let bestValue = -1;
  for (const [key, value] of totals.entries()) {
    if (value > bestValue) {
      bestValue = value;
      bestKey = key;
    }
  }

  return new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(new Date(bestKey));
}

function getMinutesToday(state: AppState, userId: string): number {
  const today = startOfDay(new Date().toISOString());
  return state.checkIns
    .filter((checkIn) => checkIn.userId === userId && startOfDay(checkIn.createdAt) === today)
    .reduce((sum, checkIn) => sum + checkIn.durationMin, 0);
}

function hasCompletedToday(state: AppState, userId: string): boolean {
  const today = startOfDay(new Date().toISOString());
  return state.checkIns.some((checkIn) => checkIn.userId === userId && startOfDay(checkIn.createdAt) === today);
}

function sameDay(leftISO: string, rightISO: string): boolean {
  return startOfDay(leftISO) === startOfDay(rightISO);
}

function startOfDay(isoString: string): string {
  const date = new Date(isoString);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

function daysAgoISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function makeInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

function randomNumber(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomMood() {
  const moods = ['firedUp', 'steady', 'playful'] as const;
  return moods[Math.floor(Math.random() * moods.length)];
}

function fallbackInteractionCopy(type: InteractionType): string {
  switch (type) {
    case 'nudge':
      return '戳你一下，再动一会儿，今天的小岛就会变亮。';
    case 'celebrate':
      return '今天也有认真为我们发光，值得被夸一句。';
    case 'confirm':
      return '这条记录我认领了，今天算数。';
    case 'like':
      return '这条打卡看着就很认真。';
    case 'comment':
      return '把今天这条记进我们的连续发光回忆里。';
  }
}
