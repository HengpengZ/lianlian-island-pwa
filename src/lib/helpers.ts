import type { AppState, InteractionType, SyncStatus, UserMood } from './types';

export const moodMeta: Record<UserMood, { label: string; badge: string }> = {
  firedUp: { label: '状态拉满', badge: '燃' },
  steady: { label: '稳稳完成', badge: '稳' },
  cozy: { label: '软乎乎地做完', badge: '柔' },
  playful: { label: '闹腾一下', badge: '甜' },
  proud: { label: '想被夸夸', badge: '亮' },
};

export const interactionMeta: Record<InteractionType, { label: string; badge: string }> = {
  like: { label: '点了个赞', badge: '赞' },
  comment: { label: '留了便签', badge: '签' },
  nudge: { label: '发来提醒', badge: '催' },
  celebrate: { label: '送来夸夸', badge: '夸' },
  confirm: { label: '一起确认', badge: '定' },
};

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function formatDateLabel(dateString: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(dateString));
}

export function formatWeekday(dateString: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    weekday: 'short',
  }).format(new Date(dateString));
}

export function formatDateTimeLabel(dateString: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export function formatReminderTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseReminderTime(value: string): { hour: number; minute: number } {
  const [hour = '20', minute = '30'] = value.split(':');
  return {
    hour: clamp(Number(hour) || 20, 0, 23),
    minute: clamp(Number(minute) || 30, 0, 59),
  };
}

export function getDisplayName(state: AppState, userId: string): string {
  if (userId === state.currentUser.id) {
    return state.currentUser.nickname;
  }
  if (userId === state.partner.id) {
    return state.partner.nickname;
  }
  return '另一半';
}

export function formatSyncStatus(status: SyncStatus): string {
  switch (status) {
    case 'demo':
      return '本地演示';
    case 'idle':
      return '待同步';
    case 'syncing':
      return '同步中';
    case 'synced':
      return '已同步';
    case 'error':
      return '同步异常';
  }
}

export function formatPushPermission(permission: NotificationPermission | 'unsupported'): string {
  switch (permission) {
    case 'granted':
      return '已允许';
    case 'denied':
      return '已拒绝';
    case 'default':
      return '未决定';
    case 'unsupported':
      return '当前设备不支持';
  }
}

export function didCompleteToday(state: AppState, userId: string): boolean {
  const today = startOfDay(new Date()).getTime();
  return state.checkIns.some(
    (checkIn) => checkIn.userId === userId && startOfDay(new Date(checkIn.createdAt)).getTime() === today,
  );
}

export function minutesToday(state: AppState, userId: string): number {
  const today = startOfDay(new Date()).getTime();
  return state.checkIns
    .filter((checkIn) => checkIn.userId === userId && startOfDay(new Date(checkIn.createdAt)).getTime() === today)
    .reduce((sum, checkIn) => sum + checkIn.durationMin, 0);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getLocalTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function toDateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = getTimeZoneParts(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function toWeekdayInTimeZone(date: Date, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  });
  return formatter.format(date);
}

export function getTimeZoneClock(date: Date, timeZone: string): { hour: number; minute: number } {
  const parts = getTimeZoneParts(date, timeZone);
  return {
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败，请重新选择一次。'));
    reader.readAsDataURL(file);
  });
}

function getTimeZoneParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const map = new Map<string, string>();
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map.set(part.type, part.value);
    }
  }

  return {
    year: map.get('year') ?? '1970',
    month: map.get('month') ?? '01',
    day: map.get('day') ?? '01',
    hour: map.get('hour') ?? '00',
    minute: map.get('minute') ?? '00',
  };
}
