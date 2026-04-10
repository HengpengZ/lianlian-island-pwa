import { refreshState } from './state-machine';
import { SUPABASE_STORAGE_BUCKET, getBrowserSupabaseClient } from './supabase';
import type {
  AppState,
  CheckInDraft,
  CreateCoupleInput,
  DailyQuestKey,
  InteractionType,
  JoinCoupleInput,
  ReminderSettings,
  WorkoutCategory,
} from './types';

export interface CloudProfileSummary {
  id: string;
  nickname: string;
  accent: string;
  reminderSettings: ReminderSettings;
}

type ProfileRow = {
  id: string;
  nickname: string;
  accent: string | null;
  partner_alerts: boolean | null;
  weekly_summary: boolean | null;
  browser_notifications: boolean | null;
  daily_reminder: boolean | null;
  reminder_hour: number | null;
  reminder_minute: number | null;
  timezone: string | null;
  last_daily_reminder_on: string | null;
  last_weekly_summary_on: string | null;
};

type CoupleRow = {
  id: string;
  invite_code: string;
  created_at: string;
  weekly_workout_goal_each: number;
  daily_step_goal: number;
  pending_partner_name: string | null;
};

type CoupleMemberRow = {
  couple_id: string;
  user_id: string;
};

type TemplateRow = {
  id: string;
  title: string;
  category: WorkoutCategory;
  duration_min: number;
  energy_reward: number;
  symbol: string;
  sort_order: number | null;
};

type CheckInRow = {
  id: string;
  user_id: string;
  template_id: string;
  duration_min: number;
  calories: number;
  steps: number;
  note: string | null;
  mood: AppState['checkIns'][number]['mood'];
  created_at: string;
  photo_url: string | null;
  photo_path: string | null;
};

type InteractionRow = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  type: InteractionType;
  content: string;
  created_at: string;
};

type QuestCompletionRow = {
  id: string;
  user_id: string;
  quest_key: DailyQuestKey;
  completed_on: string;
  created_at: string;
};

function getClient() {
  const client = getBrowserSupabaseClient();
  if (!client) {
    throw new Error('Supabase 还没有配置完成。');
  }
  return client;
}

export async function requestMagicLink(email: string) {
  const supabase = getClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function signOutCloud() {
  const supabase = getClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export async function loadCloudWorkspace(userId: string): Promise<{
  profile: CloudProfileSummary | null;
  state: AppState | null;
}> {
  const supabase = getClient();

  const { data: profileRow, error: profileError } = await supabase
    .from('profiles')
    .select('id, nickname, accent, partner_alerts, weekly_summary, browser_notifications, daily_reminder, reminder_hour, reminder_minute, timezone, last_daily_reminder_on, last_weekly_summary_on')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const profile = profileRow ? mapProfileSummary(profileRow) : null;

  const { data: membership, error: membershipError } = await supabase
    .from('couple_members')
    .select('couple_id')
    .eq('user_id', userId)
    .maybeSingle<{ couple_id: string }>();

  if (membershipError) {
    throw new Error(membershipError.message);
  }

  if (!membership?.couple_id) {
    return { profile, state: null };
  }

  const coupleId = membership.couple_id;

  const [coupleResult, membersResult, templatesResult, checkInsResult, interactionsResult, questResult] = await Promise.all([
    supabase
      .from('couples')
      .select('id, invite_code, created_at, weekly_workout_goal_each, daily_step_goal, pending_partner_name')
      .eq('id', coupleId)
      .single<CoupleRow>(),
    supabase
      .from('couple_members')
      .select('couple_id, user_id')
      .eq('couple_id', coupleId)
      .returns<CoupleMemberRow[]>(),
    supabase
      .from('workout_templates')
      .select('id, title, category, duration_min, energy_reward, symbol, sort_order')
      .eq('couple_id', coupleId)
      .order('sort_order', { ascending: true })
      .returns<TemplateRow[]>(),
    supabase
      .from('workout_checkins')
      .select('id, user_id, template_id, duration_min, calories, steps, note, mood, created_at, photo_url, photo_path')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: true })
      .returns<CheckInRow[]>(),
    supabase
      .from('interactions')
      .select('id, from_user_id, to_user_id, type, content, created_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: true })
      .returns<InteractionRow[]>(),
    supabase
      .from('daily_quest_completions')
      .select('id, user_id, quest_key, completed_on, created_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: true })
      .returns<QuestCompletionRow[]>(),
  ]);

  if (coupleResult.error) {
    throw new Error(coupleResult.error.message);
  }
  if (membersResult.error) {
    throw new Error(membersResult.error.message);
  }
  if (templatesResult.error) {
    throw new Error(templatesResult.error.message);
  }
  if (checkInsResult.error) {
    throw new Error(checkInsResult.error.message);
  }
  if (interactionsResult.error) {
    throw new Error(interactionsResult.error.message);
  }
  if (questResult.error) {
    throw new Error(questResult.error.message);
  }

  const memberIds = (membersResult.data ?? []).map((item) => item.user_id);
  const { data: memberProfiles, error: memberProfilesError } = await supabase
    .from('profiles')
    .select('id, nickname, accent, partner_alerts, weekly_summary, browser_notifications, daily_reminder, reminder_hour, reminder_minute, timezone, last_daily_reminder_on, last_weekly_summary_on')
    .in('id', memberIds)
    .returns<ProfileRow[]>();

  if (memberProfilesError) {
    throw new Error(memberProfilesError.message);
  }

  const state = buildCloudState({
    userId,
    profileRow: profileRow ?? null,
    coupleRow: coupleResult.data,
    memberRows: membersResult.data ?? [],
    memberProfiles: memberProfiles ?? [],
    templateRows: templatesResult.data ?? [],
    checkInRows: checkInsResult.data ?? [],
    interactionRows: interactionsResult.data ?? [],
    questRows: questResult.data ?? [],
  });

  return {
    profile: mapProfileSummary(profileRow ?? profileFromState(state)),
    state,
  };
}

export async function createCoupleInCloud(input: CreateCoupleInput) {
  const supabase = getClient();
  const { error } = await supabase.rpc('create_couple', {
    p_nickname: input.nickname.trim(),
    p_partner_name: input.partnerName.trim(),
    p_weekly_workout_goal_each: Math.max(2, Math.round(input.weeklyWorkoutGoal)),
    p_daily_step_goal: Math.max(1000, Math.round(input.dailyStepGoal)),
    p_timezone: input.timezone.trim(),
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function joinCoupleInCloud(input: JoinCoupleInput) {
  const supabase = getClient();
  const { error } = await supabase.rpc('join_couple_by_code', {
    p_invite_code: input.inviteCode.trim().toUpperCase(),
    p_nickname: input.nickname.trim(),
    p_timezone: input.timezone.trim(),
  });

  if (error) {
    throw new Error(error.message);
  }
}
export async function submitCheckInInCloud(state: AppState, draft: CheckInDraft, photoFile?: File | null) {
  const supabase = getClient();
  let photoPath = draft.photoPath ?? null;
  let photoUrl = draft.photoUrl ?? null;

  if (photoFile) {
    const extension = resolveFileExtension(photoFile);
    const path = `${state.coupleId}/${state.currentUser.id}/${crypto.randomUUID()}.${extension}`;
    const uploadResult = await supabase.storage
      .from(SUPABASE_STORAGE_BUCKET)
      .upload(path, photoFile, {
        contentType: photoFile.type || 'image/jpeg',
        upsert: false,
      });

    if (uploadResult.error) {
      throw new Error(uploadResult.error.message);
    }

    photoPath = uploadResult.data.path;
    photoUrl = supabase.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(uploadResult.data.path).data.publicUrl;
  }

  const { error } = await supabase.from('workout_checkins').insert({
    couple_id: state.coupleId,
    user_id: state.currentUser.id,
    template_id: draft.templateId,
    duration_min: Math.max(5, Math.round(draft.durationMin)),
    calories: Math.max(0, Math.round(draft.calories)),
    steps: Math.max(0, Math.round(draft.steps)),
    note: draft.note.trim() || null,
    mood: draft.mood,
    photo_path: photoPath,
    photo_url: photoUrl,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function sendInteractionInCloud(state: AppState, type: InteractionType, content: string) {
  const supabase = getClient();
  const { error } = await supabase.from('interactions').insert({
    couple_id: state.coupleId,
    from_user_id: state.currentUser.id,
    to_user_id: state.partner.id,
    type,
    content: content.trim(),
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function completeQuestInCloud(state: AppState, questKey: DailyQuestKey) {
  const supabase = getClient();
  const today = new Date();
  const completedOn = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const { error } = await supabase.from('daily_quest_completions').upsert(
    {
      couple_id: state.coupleId,
      user_id: state.currentUser.id,
      quest_key: questKey,
      completed_on: completedOn,
    },
    {
      onConflict: 'user_id,quest_key,completed_on',
    },
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateReminderSettingsInCloud(userId: string, settings: ReminderSettings) {
  const supabase = getClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      partner_alerts: settings.partnerAlerts,
      weekly_summary: settings.weeklySummary,
      browser_notifications: settings.browserNotifications,
      daily_reminder: settings.dailyReminder,
      reminder_hour: settings.reminderHour,
      reminder_minute: settings.reminderMinute,
      timezone: settings.timezone,
    })
    .eq('id', userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function upsertPushSubscriptionInCloud(
  userId: string,
  coupleId: string,
  subscription: PushSubscription,
) {
  const supabase = getClient();
  const json = subscription.toJSON();
  const keys = json.keys ?? {};
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      couple_id: coupleId,
      endpoint: subscription.endpoint,
      p256dh: keys.p256dh ?? '',
      auth: keys.auth ?? '',
      expiration_time: json.expirationTime ? new Date(json.expirationTime).toISOString() : null,
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      enabled: true,
    },
    {
      onConflict: 'endpoint',
    },
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function disablePushSubscriptionInCloud(userId: string, endpoint?: string | null) {
  const supabase = getClient();
  let query = supabase.from('push_subscriptions').update({ enabled: false }).eq('user_id', userId);

  if (endpoint) {
    query = query.eq('endpoint', endpoint);
  }

  const { error } = await query;
  if (error) {
    throw new Error(error.message);
  }
}

function buildCloudState(input: {
  userId: string;
  profileRow: ProfileRow | null;
  coupleRow: CoupleRow;
  memberRows: CoupleMemberRow[];
  memberProfiles: ProfileRow[];
  templateRows: TemplateRow[];
  checkInRows: CheckInRow[];
  interactionRows: InteractionRow[];
  questRows: QuestCompletionRow[];
}): AppState {
  const profileMap = new Map(input.memberProfiles.map((profile) => [profile.id, profile]));
  const currentProfile = input.profileRow ?? profileMap.get(input.userId) ?? defaultProfile(input.userId);
  const partnerMember = input.memberRows.find((member) => member.user_id !== input.userId);
  const partnerProfile = partnerMember ? profileMap.get(partnerMember.user_id) : null;

  const state: AppState = {
    appMode: 'cloud',
    coupleId: input.coupleRow.id,
    currentUser: {
      id: input.userId,
      nickname: currentProfile.nickname || '你',
      accent: currentProfile.accent || '#F48D7A',
      joined: true,
    },
    partner: partnerProfile
      ? {
          id: partnerProfile.id,
          nickname: partnerProfile.nickname || '另一半',
          accent: partnerProfile.accent || '#5CB8D7',
          joined: true,
        }
      : {
          id: 'pending-partner',
          nickname: input.coupleRow.pending_partner_name?.trim() || '另一半',
          accent: '#5CB8D7',
          joined: false,
        },
    partnerJoined: Boolean(partnerProfile),
    coupleCode: input.coupleRow.invite_code,
    createdAt: input.coupleRow.created_at,
    coupleSettings: {
      weeklyWorkoutGoalEach: input.coupleRow.weekly_workout_goal_each,
      dailyStepGoal: input.coupleRow.daily_step_goal,
      pendingPartnerName: input.coupleRow.pending_partner_name?.trim() || '另一半',
    },
    goals: [],
    templates: input.templateRows.map((template) => ({
      id: template.id,
      title: template.title,
      category: template.category,
      durationMin: template.duration_min,
      energyReward: template.energy_reward,
      symbol: template.symbol,
    })),
    checkIns: input.checkInRows.map((checkIn) => ({
      id: checkIn.id,
      userId: checkIn.user_id,
      templateId: checkIn.template_id,
      templateTitle:
        input.templateRows.find((template) => template.id === checkIn.template_id)?.title ?? '运动记录',
      durationMin: checkIn.duration_min,
      calories: checkIn.calories,
      steps: checkIn.steps,
      note: checkIn.note ?? '',
      mood: checkIn.mood,
      createdAt: checkIn.created_at,
      photoUrl: checkIn.photo_url,
      photoPath: checkIn.photo_path,
    })),
    interactions: input.interactionRows.map((interaction) => ({
      id: interaction.id,
      fromUserId: interaction.from_user_id,
      toUserId: interaction.to_user_id,
      type: interaction.type,
      content: interaction.content,
      createdAt: interaction.created_at,
    })),
    questCompletions: input.questRows.map((quest) => ({
      id: quest.id,
      userId: quest.user_id,
      questKey: quest.quest_key,
      completedOn: quest.completed_on,
      createdAt: quest.created_at,
    })),
    island: {
      level: 1,
      currentEnergy: 0,
      nextLevelEnergy: 120,
      weather: 'cloudy',
      companionMood: 'waiting',
      unlockedDecorations: [],
    },
    dailyQuests: [],
    weeklyChallenge: {
      id: 'weekly-tide-meter',
      title: '把海潮刻度灌满',
      subtitle: '本周累计完成 8 次打卡，解锁「珊瑚双人秋千」。',
      requiredCount: 8,
      completedCount: 0,
      rewardTitle: '珊瑚双人秋千',
    },
    weeklyReport: {
      totalSessions: 0,
      teamCompletionRate: 0,
      currentStreak: 0,
      bestDayLabel: '还没有高光日',
      summary: '这周还没留下打卡，先点亮今晚吧。',
    },
    reminderSettings: {
      partnerAlerts: currentProfile.partner_alerts ?? true,
      weeklySummary: currentProfile.weekly_summary ?? true,
      browserNotifications: currentProfile.browser_notifications ?? false,
      dailyReminder: currentProfile.daily_reminder ?? true,
      reminderHour: currentProfile.reminder_hour ?? 20,
      reminderMinute: currentProfile.reminder_minute ?? 30,
      timezone: currentProfile.timezone || 'Asia/Shanghai',
    },
  };

  return refreshState(state);
}

function mapProfileSummary(profile: ProfileRow): CloudProfileSummary {
  return {
    id: profile.id,
    nickname: profile.nickname || '你',
    accent: profile.accent || '#F48D7A',
    reminderSettings: {
      partnerAlerts: profile.partner_alerts ?? true,
      weeklySummary: profile.weekly_summary ?? true,
      browserNotifications: profile.browser_notifications ?? false,
      dailyReminder: profile.daily_reminder ?? true,
      reminderHour: profile.reminder_hour ?? 20,
      reminderMinute: profile.reminder_minute ?? 30,
      timezone: profile.timezone || 'Asia/Shanghai',
    },
  };
}

function defaultProfile(userId: string): ProfileRow {
  return {
    id: userId,
    nickname: '你',
    accent: '#F48D7A',
    partner_alerts: true,
    weekly_summary: true,
    browser_notifications: false,
    daily_reminder: true,
    reminder_hour: 20,
    reminder_minute: 30,
    timezone: 'Asia/Shanghai',
    last_daily_reminder_on: null,
    last_weekly_summary_on: null,
  };
}

function profileFromState(state: AppState): ProfileRow {
  return {
    id: state.currentUser.id,
    nickname: state.currentUser.nickname,
    accent: state.currentUser.accent,
    partner_alerts: state.reminderSettings.partnerAlerts,
    weekly_summary: state.reminderSettings.weeklySummary,
    browser_notifications: state.reminderSettings.browserNotifications,
    daily_reminder: state.reminderSettings.dailyReminder,
    reminder_hour: state.reminderSettings.reminderHour,
    reminder_minute: state.reminderSettings.reminderMinute,
    timezone: state.reminderSettings.timezone,
    last_daily_reminder_on: null,
    last_weekly_summary_on: null,
  };
}

function resolveFileExtension(file: File): string {
  const clean = file.name.split('.').pop()?.toLowerCase();
  if (clean && /^[a-z0-9]+$/.test(clean)) {
    return clean;
  }
  if (file.type === 'image/png') {
    return 'png';
  }
  if (file.type === 'image/webp') {
    return 'webp';
  }
  return 'jpg';
}
