import { NextRequest, NextResponse } from 'next/server';
import * as webpush from 'web-push';

import { getTimeZoneClock, toDateKeyInTimeZone, toWeekdayInTimeZone } from '@/lib/helpers';
import { getServiceSupabaseClient } from '@/lib/supabase';

export const runtime = 'nodejs';

type PushSubscriptionRow = {
  id: string;
  user_id: string;
  couple_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  enabled: boolean;
};

type ProfileRow = {
  id: string;
  nickname: string;
  browser_notifications: boolean | null;
  daily_reminder: boolean | null;
  weekly_summary: boolean | null;
  reminder_hour: number | null;
  reminder_minute: number | null;
  timezone: string | null;
  last_daily_reminder_on: string | null;
  last_weekly_summary_on: string | null;
};

type CoupleMemberRow = {
  couple_id: string;
  user_id: string;
};

type CoupleRow = {
  id: string;
  pending_partner_name: string | null;
};

type CheckInRow = {
  couple_id: string;
  user_id: string;
  created_at: string;
};

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization');
  if (cronSecret && authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }

  const publicVapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateVapidKey = process.env.VAPID_PRIVATE_KEY;
  const contactEmail = process.env.VAPID_CONTACT_EMAIL || 'codex-local@example.com';
  if (!publicVapidKey || !privateVapidKey) {
    return NextResponse.json({ error: '缺少 VAPID key' }, { status: 500 });
  }

  webpush.setVapidDetails(`mailto:${contactEmail}`, publicVapidKey, privateVapidKey);

  const supabase = getServiceSupabaseClient();
  const { data: subscriptionRows, error: subscriptionError } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, couple_id, endpoint, p256dh, auth, enabled')
    .eq('enabled', true)
    .returns<PushSubscriptionRow[]>();

  if (subscriptionError) {
    return NextResponse.json({ error: subscriptionError.message }, { status: 500 });
  }

  if (!subscriptionRows?.length) {
    return NextResponse.json({ sent: 0, skipped: 0, disabled: 0 });
  }

  const userIds = [...new Set(subscriptionRows.map((row) => row.user_id))];
  const coupleIds = [...new Set(subscriptionRows.map((row) => row.couple_id))];
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString();

  const [profilesResult, coupleMembersResult, couplesResult, checkInsResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, nickname, browser_notifications, daily_reminder, weekly_summary, reminder_hour, reminder_minute, timezone, last_daily_reminder_on, last_weekly_summary_on')
      .in('id', userIds)
      .returns<ProfileRow[]>(),
    supabase
      .from('couple_members')
      .select('couple_id, user_id')
      .in('couple_id', coupleIds)
      .returns<CoupleMemberRow[]>(),
    supabase
      .from('couples')
      .select('id, pending_partner_name')
      .in('id', coupleIds)
      .returns<CoupleRow[]>(),
    supabase
      .from('workout_checkins')
      .select('couple_id, user_id, created_at')
      .in('couple_id', coupleIds)
      .gte('created_at', since)
      .returns<CheckInRow[]>(),
  ]);

  if (profilesResult.error) {
    return NextResponse.json({ error: profilesResult.error.message }, { status: 500 });
  }
  if (coupleMembersResult.error) {
    return NextResponse.json({ error: coupleMembersResult.error.message }, { status: 500 });
  }
  if (couplesResult.error) {
    return NextResponse.json({ error: couplesResult.error.message }, { status: 500 });
  }
  if (checkInsResult.error) {
    return NextResponse.json({ error: checkInsResult.error.message }, { status: 500 });
  }

  const now = new Date();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const profiles = new Map((profilesResult.data ?? []).map((row) => [row.id, row]));
  const couples = new Map((couplesResult.data ?? []).map((row) => [row.id, row]));
  const membersByCouple = new Map<string, string[]>();
  for (const row of coupleMembersResult.data ?? []) {
    const existing = membersByCouple.get(row.couple_id) ?? [];
    existing.push(row.user_id);
    membersByCouple.set(row.couple_id, existing);
  }

  const checkInsByCouple = new Map<string, CheckInRow[]>();
  for (const row of checkInsResult.data ?? []) {
    const existing = checkInsByCouple.get(row.couple_id) ?? [];
    existing.push(row);
    checkInsByCouple.set(row.couple_id, existing);
  }

  const subscriptionsByUser = new Map<string, PushSubscriptionRow[]>();
  for (const row of subscriptionRows) {
    const existing = subscriptionsByUser.get(row.user_id) ?? [];
    existing.push(row);
    subscriptionsByUser.set(row.user_id, existing);
  }

  let sent = 0;
  let skipped = 0;
  let disabled = 0;

  for (const userId of userIds) {
    const profile = profiles.get(userId);
    if (!profile || !profile.browser_notifications) {
      skipped += subscriptionsByUser.get(userId)?.length ?? 0;
      continue;
    }

    const subscriptions = subscriptionsByUser.get(userId) ?? [];
    if (!subscriptions.length) {
      continue;
    }

    const timezone = profile.timezone || 'Asia/Shanghai';
    const clock = getTimeZoneClock(now, timezone);
    const todayKey = toDateKeyInTimeZone(now, timezone);
    const weekday = toWeekdayInTimeZone(now, timezone);
    const reminderHour = profile.reminder_hour ?? 20;
    const reminderMinute = profile.reminder_minute ?? 30;

    if (clock.hour !== reminderHour || clock.minute !== reminderMinute) {
      skipped += subscriptions.length;
      continue;
    }

    const coupleId = subscriptions[0]?.couple_id;
    const coupleCheckIns = coupleId ? checkInsByCouple.get(coupleId) ?? [] : [];
    const didWorkOutToday = coupleCheckIns.some(
      (checkIn) => checkIn.user_id === userId && toDateKeyInTimeZone(new Date(checkIn.created_at), timezone) === todayKey,
    );

    const memberIds = coupleId ? membersByCouple.get(coupleId) ?? [] : [];
    const partnerId = memberIds.find((id) => id !== userId) ?? null;
    const partnerName = partnerId
      ? profiles.get(partnerId)?.nickname || '另一半'
      : couples.get(coupleId ?? '')?.pending_partner_name || '另一半';
    const partnerWorkedOutToday = coupleCheckIns.some(
      (checkIn) => checkIn.user_id === partnerId && toDateKeyInTimeZone(new Date(checkIn.created_at), timezone) === todayKey,
    );

    let payload: { title: string; body: string; url: string; tag: string } | null = null;
    let profilePatch: Partial<ProfileRow> | null = null;

    if (profile.daily_reminder && profile.last_daily_reminder_on !== todayKey && !didWorkOutToday) {
      payload = {
        title: '恋恋岛',
        body: partnerWorkedOutToday
          ? `${partnerName} 已经先点亮今天了，回应一下，让小岛一起发光吧。`
          : '今天动一动，小岛的恋爱天气就会变好。',
        url: `${appUrl}/check-in`,
        tag: `daily-${userId}-${todayKey}`,
      };
      profilePatch = { last_daily_reminder_on: todayKey };
    } else if (profile.weekly_summary && profile.last_weekly_summary_on !== todayKey && weekday === 'Mon') {
      const weeklyCount = coupleCheckIns.filter(
        (checkIn) => new Date(checkIn.created_at).getTime() >= now.getTime() - 1000 * 60 * 60 * 24 * 7,
      ).length;
      payload = {
        title: '你们的本周小结',
        body: `过去 7 天一共留下了 ${weeklyCount} 条双人记录，打开恋恋岛，把这份默契继续养下去。`,
        url: `${appUrl}/us`,
        tag: `weekly-${userId}-${todayKey}`,
      };
      profilePatch = { last_weekly_summary_on: todayKey };
    }

    if (!payload || !profilePatch) {
      skipped += subscriptions.length;
      continue;
    }

    let deliveredToAnyDevice = false;
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              auth: subscription.auth,
              p256dh: subscription.p256dh,
            },
          },
          JSON.stringify({
            ...payload,
            icon: `${appUrl}/icon-192.png`,
            badge: `${appUrl}/icon-192.png`,
          }),
        );
        deliveredToAnyDevice = true;
        sent += 1;
      } catch (error) {
        const statusCode = typeof error === 'object' && error && 'statusCode' in error ? Number(error.statusCode) : 0;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from('push_subscriptions').update({ enabled: false }).eq('id', subscription.id);
          disabled += 1;
        } else {
          skipped += 1;
        }
      }
    }

    if (deliveredToAnyDevice) {
      await supabase.from('profiles').update(profilePatch).eq('id', userId);
    }
  }

  return NextResponse.json({ sent, skipped, disabled });
}
