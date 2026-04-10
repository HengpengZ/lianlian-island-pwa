'use client';
/* eslint-disable @next/next/no-img-element */

import { GlassCard } from '@/components/glass-card';
import { PageHeader } from '@/components/page-header';
import { useAppState } from '@/lib/app-state';
import {
  formatDateTimeLabel,
  formatPushPermission,
  formatReminderTime,
  formatSyncStatus,
  getDisplayName,
  getLocalTimezone,
  interactionMeta,
  moodMeta,
  parseReminderTime,
  percent,
} from '@/lib/helpers';

export default function UsPage() {
  const {
    ready,
    state,
    syncStatus,
    pushPermission,
    authNotice,
    errorMessage,
    updateReminderSettings,
    enablePushNotifications,
    disablePushNotifications,
    signOut,
    resetAll,
    clearMessages,
  } = useAppState();

  if (!ready) {
    return null;
  }

  if (!state) {
    return (
      <section className="page-stack">
        <PageHeader kicker="还没有小岛" title="先去首页开始你们的双人故事" subtitle="创建恋恋岛之后，这一页才会开始积累真正的回忆。" />
      </section>
    );
  }

  const recentCheckIns = [...state.checkIns].sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 6);
  const recentInteractions = [...state.interactions].sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 5);
  const reminderTime = formatReminderTime(state.reminderSettings.reminderHour, state.reminderSettings.reminderMinute);
  const syncLabel = state.appMode === 'cloud' ? formatSyncStatus(syncStatus) : '本地演示';
  const permissionLabel = formatPushPermission(pushPermission);

  return (
    <section className="page-stack">
      <PageHeader
        kicker="你们的恋爱存档"
        title="运动进度，也可以像纪念册"
        subtitle="这里保留的不只是数字，还有照片、夸夸、提醒、连续记录和那些围绕运动发生的小情绪。"
      />

      {(authNotice || errorMessage) ? (
        <GlassCard>
          <div className="card-row card-row--spread card-row--wrap">
            <p className="card-copy">{errorMessage ?? authNotice}</p>
            <button type="button" className="ghost-button" onClick={() => clearMessages()}>
              收起
            </button>
          </div>
        </GlassCard>
      ) : null}

      <GlassCard>
        <div className="stats-grid">
          <div>
            <p className="eyebrow">本周打卡</p>
            <strong className="stat-number">{state.weeklyReport.totalSessions}</strong>
          </div>
          <div>
            <p className="eyebrow">默契完成度</p>
            <strong className="stat-number">{percent(state.weeklyReport.teamCompletionRate)}</strong>
          </div>
          <div>
            <p className="eyebrow">连续发光</p>
            <strong className="stat-number">{state.weeklyReport.currentStreak}天</strong>
          </div>
          <div>
            <p className="eyebrow">同步状态</p>
            <strong className="stat-number">{syncLabel}</strong>
          </div>
        </div>
        <p className="card-copy">{state.weeklyReport.summary}</p>
      </GlassCard>

      <div className="feature-grid feature-grid--two">
        <GlassCard>
          <p className="eyebrow">最近打卡</p>
          <div className="stack-sm">
            {recentCheckIns.length ? recentCheckIns.map((checkIn) => (
              <div key={checkIn.id} className="timeline-item">
                <div className="card-row card-row--spread card-row--wrap">
                  <strong>{getDisplayName(state, checkIn.userId)} | {checkIn.templateTitle}</strong>
                  <span className="muted-copy">{formatDateTimeLabel(checkIn.createdAt)}</span>
                </div>
                {checkIn.photoUrl ? <img className="checkin-photo checkin-photo--small" src={checkIn.photoUrl} alt="最近一条打卡照片" /> : null}
                <p className="muted-copy">{checkIn.durationMin} 分钟 | {checkIn.steps} 步 | {moodMeta[checkIn.mood].label}</p>
                {checkIn.note ? <p className="card-copy">{checkIn.note}</p> : null}
              </div>
            )) : <p className="muted-copy">还没有任何打卡记录，今天就从第一条开始吧。</p>}
          </div>
        </GlassCard>

        <GlassCard>
          <p className="eyebrow">最近互动</p>
          <div className="stack-sm">
            {recentInteractions.length ? recentInteractions.map((interaction) => (
              <div key={interaction.id} className="timeline-item">
                <div className="card-row card-row--spread card-row--wrap">
                  <strong>{interactionMeta[interaction.type].badge} {interactionMeta[interaction.type].label}</strong>
                  <span className="muted-copy">{formatDateTimeLabel(interaction.createdAt)}</span>
                </div>
                <p className="card-copy">{interaction.content}</p>
              </div>
            )) : <p className="muted-copy">还没有互动记录，发一句夸夸会让这里马上有温度。</p>}
          </div>
        </GlassCard>
      </div>

      <GlassCard>
        <p className="eyebrow">提醒与陪伴</p>
        <div className="toggle-list">
          <label className="toggle-row">
            <span>另一半动态提醒</span>
            <input type="checkbox" checked={state.reminderSettings.partnerAlerts} onChange={(event) => void updateReminderSettings({ partnerAlerts: event.target.checked })} />
          </label>
          <label className="toggle-row">
            <span>每日提醒</span>
            <input type="checkbox" checked={state.reminderSettings.dailyReminder} onChange={(event) => void updateReminderSettings({ dailyReminder: event.target.checked })} />
          </label>
          <label className="toggle-row">
            <span>每周小结提醒</span>
            <input type="checkbox" checked={state.reminderSettings.weeklySummary} onChange={(event) => void updateReminderSettings({ weeklySummary: event.target.checked })} />
          </label>
          <label className="toggle-row">
            <span>开启网页提醒</span>
            <input type="checkbox" checked={state.reminderSettings.browserNotifications} onChange={(event) => {
              if (event.target.checked) {
                void enablePushNotifications();
              } else {
                void disablePushNotifications();
              }
            }} />
          </label>
        </div>
        <div className="feature-grid feature-grid--two">
          <label className="field">
            <span>提醒时间</span>
            <input
              type="time"
              step={900}
              value={reminderTime}
              onChange={(event) => {
                const parsed = parseReminderTime(event.target.value);
                void updateReminderSettings({
                  reminderHour: parsed.hour,
                  reminderMinute: parsed.minute,
                });
              }}
            />
          </label>
          <div className="field">
            <span>时区</span>
            <div className="tag-row">
              <span className="tag">{state.reminderSettings.timezone}</span>
              <button type="button" className="ghost-button" onClick={() => void updateReminderSettings({ timezone: getLocalTimezone() })}>
                使用当前时区
              </button>
            </div>
          </div>
        </div>
        <div className="cta-row">
          <span className="muted-copy">通知权限：{permissionLabel}</span>
          {!state.reminderSettings.browserNotifications ? (
            <button type="button" className="secondary-button" onClick={() => void enablePushNotifications()}>
              开启网页提醒
            </button>
          ) : (
            <button type="button" className="ghost-button" onClick={() => void disablePushNotifications()}>
              关闭网页提醒
            </button>
          )}
        </div>
      </GlassCard>

      <GlassCard>
        <div className="card-row card-row--spread card-row--wrap">
          <div>
            <p className="eyebrow">情侣暗号</p>
            <h3 className="card-title">邀请码：{state.coupleCode}</h3>
            <p className="card-copy">装到 iPhone 主屏幕后，只要允许提醒，日常催一催和晚安前的小提示就会在 {reminderTime} 准时送达。</p>
          </div>
          <div className="action-row">
            <button type="button" className="ghost-button" onClick={() => void navigator.clipboard.writeText(state.coupleCode)}>
              复制邀请码
            </button>
            {state.appMode === 'cloud' ? (
              <button type="button" className="ghost-button ghost-button--danger" onClick={() => void signOut()}>
                退出登录
              </button>
            ) : (
              <button type="button" className="ghost-button ghost-button--danger" onClick={() => void resetAll()}>
                重置演示数据
              </button>
            )}
          </div>
        </div>
      </GlassCard>
    </section>
  );
}
