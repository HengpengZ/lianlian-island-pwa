'use client';

import type { Session } from '@supabase/supabase-js';
import { createContext, startTransition, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  completeQuest as completeQuestInState,
  createSeedState,
  sendInteraction as sendInteractionInState,
  simulatePartnerCheckIn as simulatePartnerCheckInState,
  submitCheckIn as submitCheckInState,
  updateReminderSettings as updateReminderSettingsInState,
} from './state-machine';
import type { CloudProfileSummary } from './cloud';
import {
  completeQuestInCloud,
  createCoupleInCloud,
  disablePushSubscriptionInCloud,
  joinCoupleInCloud,
  loadCloudWorkspace,
  requestMagicLink as requestMagicLinkInCloud,
  sendInteractionInCloud,
  signOutCloud,
  submitCheckInInCloud,
  updateReminderSettingsInCloud,
  upsertPushSubscriptionInCloud,
} from './cloud';
import { getLocalTimezone, readFileAsDataUrl } from './helpers';
import {
  getPushPermission,
  subscribeToPushNotifications,
  supportsPushNotifications,
  unsubscribeFromPushNotifications,
} from './push';
import { getBrowserSupabaseClient, isSupabaseConfigured } from './supabase';
import type {
  AppState,
  CheckInDraft,
  CreateCoupleInput,
  DailyQuestKey,
  InteractionType,
  JoinCoupleInput,
  ReminderSettings,
  SetupInput,
  SyncStatus,
} from './types';

const STORAGE_KEY = 'lianlian-island-state-v2';

type PushPermissionState = NotificationPermission | 'unsupported';

type AppStateContextValue = {
  ready: boolean;
  supabaseConfigured: boolean;
  session: Session | null;
  profile: CloudProfileSummary | null;
  state: AppState | null;
  syncStatus: SyncStatus;
  authNotice: string | null;
  errorMessage: string | null;
  pushPermission: PushPermissionState;
  pushSupported: boolean;
  requestMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  createCouple: (input: CreateCoupleInput) => Promise<void>;
  joinCouple: (input: JoinCoupleInput) => Promise<void>;
  setupIsland: (input: SetupInput) => Promise<void>;
  submitCheckIn: (draft: CheckInDraft, photoFile?: File | null) => Promise<void>;
  sendInteraction: (type: InteractionType, content: string) => Promise<void>;
  completeQuest: (questKey: DailyQuestKey) => Promise<void>;
  simulatePartnerCheckIn: () => Promise<void>;
  updateReminderSettings: (patch: Partial<ReminderSettings>) => Promise<void>;
  enablePushNotifications: () => Promise<void>;
  disablePushNotifications: () => Promise<void>;
  resetAll: () => Promise<void>;
  clearMessages: () => void;
};

const AppStateContext = createContext<AppStateContextValue | null>(null);

function messageFromError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '出了点问题，请稍后再试。';
}

async function hydrateCloudWorkspace(input: {
  userId: string;
  setProfile: (value: CloudProfileSummary | null) => void;
  setState: (value: AppState | null) => void;
  setSyncStatus: (value: SyncStatus) => void;
  setErrorMessage: (value: string | null) => void;
}) {
  try {
    input.setSyncStatus('syncing');
    const next = await loadCloudWorkspace(input.userId);
    startTransition(() => {
      input.setProfile(next.profile);
      input.setState(next.state);
      input.setSyncStatus('synced');
      input.setErrorMessage(null);
    });
  } catch (error) {
    startTransition(() => {
      input.setErrorMessage(messageFromError(error));
      input.setSyncStatus('error');
    });
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const supabaseConfigured = isSupabaseConfigured();
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<CloudProfileSummary | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(supabaseConfigured ? 'idle' : 'demo');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pushPermission, setPushPermission] = useState<PushPermissionState>('unsupported');
  const [pushSupported, setPushSupported] = useState(false);

  const reloadCloudState = async (userId: string) => {
    await hydrateCloudWorkspace({
      userId,
      setProfile,
      setState,
      setSyncStatus,
      setErrorMessage,
    });
  };

  useEffect(() => {
    setPushPermission(getPushPermission());
    setPushSupported(supportsPushNotifications());
  }, []);

  useEffect(() => {
    if (supabaseConfigured) {
      return;
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setState(JSON.parse(raw) as AppState);
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setReady(true);
      setSyncStatus('demo');
    }
  }, [supabaseConfigured]);

  useEffect(() => {
    if (supabaseConfigured || !ready) {
      return;
    }

    if (state) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, [ready, state, supabaseConfigured]);

  useEffect(() => {
    if (!supabaseConfigured) {
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setReady(true);
      return;
    }
    const client = supabase;

    let active = true;

    async function bootstrap() {
      const { data, error } = await client.auth.getSession();
      if (!active) {
        return;
      }

      if (error) {
        setErrorMessage(error.message);
        setSyncStatus('error');
      }

      startTransition(() => {
        setSession(data.session);
      });

      if (data.session?.user.id) {
        await hydrateCloudWorkspace({
          userId: data.session.user.id,
          setProfile,
          setState,
          setSyncStatus,
          setErrorMessage,
        });
      }

      if (active) {
        setReady(true);
      }
    }

    void bootstrap();

    const listener = client.auth.onAuthStateChange((_event: string, nextSession: Session | null) => {
      if (!active) {
        return;
      }

      startTransition(() => {
        setSession(nextSession);
        setAuthNotice(null);
      });

      if (!nextSession) {
        startTransition(() => {
          setProfile(null);
          setState(null);
          setSyncStatus('idle');
          setReady(true);
        });
        return;
      }

      void hydrateCloudWorkspace({
        userId: nextSession.user.id,
        setProfile,
        setState,
        setSyncStatus,
        setErrorMessage,
      });
    });

    return () => {
      active = false;
      listener.data.subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    if (!supabaseConfigured || !session?.user.id || !state || state.appMode !== 'cloud') {
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      return;
    }

    const coupleId = state.coupleId;
    const currentUserId = session.user.id;
    const currentPartnerName = state.partner.nickname;
    const partnerAlerts = state.reminderSettings.partnerAlerts;
    const partnerJoined = state.partnerJoined;

    function maybeNotify(kind: 'checkin' | 'interaction', payload: Record<string, unknown>) {
      if (!partnerAlerts || !partnerJoined || getPushPermission() !== 'granted') {
        return;
      }

      if (kind === 'checkin' && payload.user_id !== currentUserId) {
        const body = typeof payload.note === 'string' && payload.note.trim()
          ? payload.note.trim()
          : `${currentPartnerName} 刚刚写下了一条新打卡。`;
        new Notification(`${currentPartnerName} 点亮了今天的小岛`, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: String(payload.id ?? 'partner-checkin'),
        });
      }

      if (kind === 'interaction' && payload.from_user_id !== currentUserId) {
        new Notification(`${currentPartnerName} 给你留了一句贴贴`, {
          body: String(payload.content ?? '打开恋恋岛看看 TA 说了什么。'),
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: String(payload.id ?? 'partner-interaction'),
        });
      }
    }

    const channel = supabase
      .channel(`couple-${coupleId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'workout_checkins', filter: `couple_id=eq.${coupleId}` },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            maybeNotify('checkin', payload.new as Record<string, unknown>);
          }
          void reloadCloudState(currentUserId);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'interactions', filter: `couple_id=eq.${coupleId}` },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            maybeNotify('interaction', payload.new as Record<string, unknown>);
          }
          void reloadCloudState(currentUserId);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_quest_completions', filter: `couple_id=eq.${coupleId}` },
        () => {
          void reloadCloudState(currentUserId);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_members', filter: `couple_id=eq.${coupleId}` },
        () => {
          void reloadCloudState(currentUserId);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [session?.user.id, state, supabaseConfigured]);

  const value: AppStateContextValue = {
    ready,
    supabaseConfigured,
    session,
    profile,
    state,
    syncStatus,
    authNotice,
    errorMessage,
    pushPermission,
    pushSupported,
    async requestMagicLink(email) {
      try {
        setErrorMessage(null);
        setAuthNotice(null);
        await requestMagicLinkInCloud(email);
        setAuthNotice('登录链接已发送，请在 iPhone Safari 或当前浏览器里打开完成登录。');
      } catch (error) {
        setErrorMessage(messageFromError(error));
        throw error;
      }
    },
    async signOut() {
      if (!supabaseConfigured) {
        return;
      }
      try {
        await signOutCloud();
        startTransition(() => {
          setSession(null);
          setProfile(null);
          setState(null);
          setAuthNotice(null);
          setErrorMessage(null);
          setSyncStatus('idle');
        });
      } catch (error) {
        setErrorMessage(messageFromError(error));
        throw error;
      }
    },
    async createCouple(input) {
      try {
        setErrorMessage(null);
        setSyncStatus('syncing');
        await createCoupleInCloud(input);
        if (session?.user.id) {
          await reloadCloudState(session.user.id);
        }
      } catch (error) {
        setErrorMessage(messageFromError(error));
        setSyncStatus('error');
        throw error;
      }
    },
    async joinCouple(input) {
      try {
        setErrorMessage(null);
        setSyncStatus('syncing');
        await joinCoupleInCloud(input);
        if (session?.user.id) {
          await reloadCloudState(session.user.id);
        }
      } catch (error) {
        setErrorMessage(messageFromError(error));
        setSyncStatus('error');
        throw error;
      }
    },
    async setupIsland(input) {
      if (supabaseConfigured) {
        return;
      }
      const next = createSeedState({
        ...input,
        timezone: input.timezone ?? getLocalTimezone(),
      });
      startTransition(() => {
        setState(next);
        setSyncStatus('demo');
        setErrorMessage(null);
      });
    },
    async submitCheckIn(draft, photoFile) {
      if (!state) {
        return;
      }

      if (state.appMode === 'cloud') {
        try {
          setErrorMessage(null);
          setSyncStatus('syncing');
          await submitCheckInInCloud(state, draft, photoFile);
          if (session?.user.id) {
            await reloadCloudState(session.user.id);
          }
        } catch (error) {
          setErrorMessage(messageFromError(error));
          setSyncStatus('error');
          throw error;
        }
        return;
      }

      const photoUrl = photoFile ? await readFileAsDataUrl(photoFile) : draft.photoUrl ?? null;
      const next = submitCheckInState(state, {
        ...draft,
        photoUrl,
        photoPath: null,
      });
      startTransition(() => setState(next));
    },
    async sendInteraction(type, content) {
      if (!state) {
        return;
      }

      if (state.appMode === 'cloud') {
        try {
          setErrorMessage(null);
          setSyncStatus('syncing');
          await sendInteractionInCloud(state, type, content);
          if (session?.user.id) {
            await reloadCloudState(session.user.id);
          }
        } catch (error) {
          setErrorMessage(messageFromError(error));
          setSyncStatus('error');
          throw error;
        }
        return;
      }

      const next = sendInteractionInState(state, type, content);
      startTransition(() => setState(next));
    },
    async completeQuest(questKey) {
      if (!state) {
        return;
      }

      if (state.appMode === 'cloud') {
        try {
          setErrorMessage(null);
          setSyncStatus('syncing');
          await completeQuestInCloud(state, questKey);
          if (session?.user.id) {
            await reloadCloudState(session.user.id);
          }
        } catch (error) {
          setErrorMessage(messageFromError(error));
          setSyncStatus('error');
          throw error;
        }
        return;
      }

      const next = completeQuestInState(state, questKey);
      startTransition(() => setState(next));
    },
    async simulatePartnerCheckIn() {
      if (!state || state.appMode === 'cloud') {
        return;
      }
      const next = simulatePartnerCheckInState(state);
      startTransition(() => setState(next));
    },
    async updateReminderSettings(patch) {
      if (!state) {
        return;
      }

      const mergedSettings = {
        ...state.reminderSettings,
        ...patch,
      };

      if (state.appMode === 'cloud') {
        startTransition(() => {
          setState((current) => (current ? updateReminderSettingsInState(current, patch) : current));
        });
        try {
          setErrorMessage(null);
          setSyncStatus('syncing');
          await updateReminderSettingsInCloud(state.currentUser.id, mergedSettings);
          if (patch.browserNotifications === false) {
            const endpoint = await unsubscribeFromPushNotifications();
            await disablePushSubscriptionInCloud(state.currentUser.id, endpoint);
            setPushPermission(getPushPermission());
          }
          if (session?.user.id) {
            await reloadCloudState(session.user.id);
          }
        } catch (error) {
          setErrorMessage(messageFromError(error));
          setSyncStatus('error');
          throw error;
        }
        return;
      }

      const next = updateReminderSettingsInState(state, patch);
      startTransition(() => setState(next));
    },
    async enablePushNotifications() {
      if (!state) {
        throw new Error('请先创建或加入你们的恋恋岛。');
      }
      if (!pushSupported) {
        throw new Error('当前设备暂时不支持网页推送提醒。');
      }

      try {
        if (state.appMode === 'cloud') {
          const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
          if (!vapidKey) {
            throw new Error('缺少 NEXT_PUBLIC_VAPID_PUBLIC_KEY。');
          }
          const subscription = await subscribeToPushNotifications(vapidKey);
          setPushPermission(getPushPermission());
          setSyncStatus('syncing');
          await upsertPushSubscriptionInCloud(state.currentUser.id, state.coupleId, subscription);
          await updateReminderSettingsInCloud(state.currentUser.id, {
            ...state.reminderSettings,
            browserNotifications: true,
          });
          if (session?.user.id) {
            await reloadCloudState(session.user.id);
          }
          return;
        }

        const permission = await Notification.requestPermission();
        setPushPermission(permission);
        if (permission !== 'granted') {
          throw new Error('你还没有允许通知权限。');
        }
        const next = updateReminderSettingsInState(state, { browserNotifications: true });
        startTransition(() => setState(next));
        new Notification('恋恋岛', {
          body: '演示模式下的提醒已经准备好了。',
        });
      } catch (error) {
        setErrorMessage(messageFromError(error));
        setSyncStatus(state.appMode === 'cloud' ? 'error' : 'demo');
        throw error;
      }
    },
    async disablePushNotifications() {
      if (!state) {
        return;
      }

      try {
        const endpoint = await unsubscribeFromPushNotifications();
        setPushPermission(getPushPermission());

        if (state.appMode === 'cloud') {
          setSyncStatus('syncing');
          await disablePushSubscriptionInCloud(state.currentUser.id, endpoint);
          await updateReminderSettingsInCloud(state.currentUser.id, {
            ...state.reminderSettings,
            browserNotifications: false,
          });
          if (session?.user.id) {
            await reloadCloudState(session.user.id);
          }
          return;
        }

        const next = updateReminderSettingsInState(state, { browserNotifications: false });
        startTransition(() => setState(next));
      } catch (error) {
        setErrorMessage(messageFromError(error));
        setSyncStatus(state.appMode === 'cloud' ? 'error' : 'demo');
        throw error;
      }
    },
    async resetAll() {
      if (supabaseConfigured) {
        return;
      }
      startTransition(() => {
        setState(null);
        setErrorMessage(null);
      });
      window.localStorage.removeItem(STORAGE_KEY);
    },
    clearMessages() {
      setAuthNotice(null);
      setErrorMessage(null);
    },
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return context;
}
