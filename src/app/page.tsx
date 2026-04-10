'use client';
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from 'react';

import { GlassCard } from '@/components/glass-card';
import { IslandScene } from '@/components/island-scene';
import { MetricRing } from '@/components/metric-ring';
import { PageHeader } from '@/components/page-header';
import { useAppState } from '@/lib/app-state';
import { didCompleteToday, formatSyncStatus, getLocalTimezone, minutesToday, percent } from '@/lib/helpers';
import type { AppState, CreateCoupleInput, JoinCoupleInput, SetupInput } from '@/lib/types';

const initialDemoSetup: SetupInput = {
  yourName: '',
  partnerName: '',
  weeklyWorkoutGoal: 4,
  dailyStepGoal: 8000,
};

type LatestCheckIn = AppState['checkIns'][number] | null;

function buildCreateForm(): CreateCoupleInput {
  return {
    nickname: '',
    partnerName: '',
    weeklyWorkoutGoal: 4,
    dailyStepGoal: 8000,
    timezone: getLocalTimezone(),
  };
}

function buildJoinForm(): JoinCoupleInput {
  return {
    nickname: '',
    inviteCode: '',
    timezone: getLocalTimezone(),
  };
}

export default function HomePage() {
  const {
    ready,
    supabaseConfigured,
    session,
    profile,
    state,
    syncStatus,
    authNotice,
    errorMessage,
    requestMagicLink,
    createCouple,
    joinCouple,
    setupIsland,
    sendInteraction,
    simulatePartnerCheckIn,
    clearMessages,
  } = useAppState();
  const [authEmail, setAuthEmail] = useState('');
  const [demoSetup, setDemoSetup] = useState(initialDemoSetup);
  const [createForm, setCreateForm] = useState<CreateCoupleInput>(() => buildCreateForm());
  const [joinForm, setJoinForm] = useState<JoinCoupleInput>(() => buildJoinForm());
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const suggestedNickname = profile?.nickname || session?.user.email?.split('@')[0] || '';
  const createNicknameValue = createForm.nickname || suggestedNickname;
  const joinNicknameValue = joinForm.nickname || suggestedNickname;

  const latest = useMemo<LatestCheckIn>(() => {
    if (!state) {
      return null;
    }
    return [...state.checkIns].sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0] ?? null;
  }, [state]);

  if (!ready) {
    return <LoadingCard />;
  }

  if (!supabaseConfigured) {
    return (
      <section className="page-stack">
        <PageHeader
          kicker="本地恋爱样机"
          title="先把你们的小岛点亮"
          subtitle="当前还没接 Supabase，这一版会以本地演示模式运行，适合先磨中文体验、情侣氛围和页面细节。"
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

        {!state ? (
          <>
            <GlassCard>
              <div className="onboarding-grid">
                <div>
                  <p className="eyebrow">先搭出关系感</p>
                  <h3 className="card-title">先生成你们的恋恋岛</h3>
                  <p className="card-copy">
                    这里保留了完整的情侣产品气质和交互节奏。等你把 Supabase 三个关键值补上，再切到真实云同步。
                  </p>
                </div>

                <div className="form-grid">
                  <label className="field">
                    <span>你的昵称</span>
                    <input value={demoSetup.yourName} onChange={(event) => setDemoSetup({ ...demoSetup, yourName: event.target.value })} placeholder="比如：阿恒" />
                  </label>
                  <label className="field">
                    <span>另一半昵称</span>
                    <input value={demoSetup.partnerName} onChange={(event) => setDemoSetup({ ...demoSetup, partnerName: event.target.value })} placeholder="比如：连连" />
                  </label>
                  <label className="field">
                    <span>每人每周目标</span>
                    <input type="number" min={2} max={7} value={demoSetup.weeklyWorkoutGoal} onChange={(event) => setDemoSetup({ ...demoSetup, weeklyWorkoutGoal: Number(event.target.value) || 4 })} />
                  </label>
                  <label className="field">
                    <span>每日步数目标</span>
                    <input type="number" min={3000} max={20000} step={500} value={demoSetup.dailyStepGoal} onChange={(event) => setDemoSetup({ ...demoSetup, dailyStepGoal: Number(event.target.value) || 8000 })} />
                  </label>
                </div>
              </div>

              <div className="cta-row">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    if (!demoSetup.yourName.trim() || !demoSetup.partnerName.trim()) {
                      return;
                    }
                    void setupIsland(demoSetup);
                  }}
                >
                  生成恋恋岛
                </button>
                <p className="muted-copy">准备切云端时，只要把 `.env.local` 里 3 个 Supabase 参数补上就行。</p>
              </div>
            </GlassCard>

            <div className="feature-grid feature-grid--three">
              <GlassCard>
                <p className="eyebrow">双人天气</p>
                <h3 className="card-title">每次打卡都会改写同一座岛</h3>
                <p className="card-copy">不是各记各的，是你们一起把今天过成什么样。</p>
              </GlassCard>
              <GlassCard>
                <p className="eyebrow">低负担记录</p>
                <h3 className="card-title">手动打卡也能很有温度</h3>
                <p className="card-copy">不假装接入做不到的能力，保留一条真正会想写给对方的话。</p>
              </GlassCard>
              <GlassCard>
                <p className="eyebrow">关系优先</p>
                <h3 className="card-title">它更像恋爱纪念册，不像报表</h3>
                <p className="card-copy">照片、夸夸、提醒和双人装饰，都会让产品更像陪伴而不是 KPI。</p>
              </GlassCard>
            </div>
          </>
        ) : (
          <IslandDashboard
            stateModeLabel="本地演示"
            latest={latest}
            onCopyCode={async () => {
              await navigator.clipboard.writeText(state.coupleCode);
              setCopyNotice('邀请码已复制，发给 TA 就好。');
            }}
            onSendCelebrate={() => void sendInteraction('celebrate', '今天也有在认真为我们发光。')}
            onSendNudge={() => void sendInteraction('nudge', '来嘛，动一动，今晚的小岛会更亮。')}
            onPreviewPartner={() => void simulatePartnerCheckIn()}
            message={copyNotice}
            onDismissMessage={() => setCopyNotice(null)}
          />
        )}
      </section>
    );
  }

  if (!session) {
    return (
      <section className="page-stack">
        <PageHeader
          kicker="云端登录"
          title="用邮箱把你们连到同一座岛"
          subtitle="这里使用邮箱登录链接，最适合 iPhone Safari 和添加到主屏幕后使用的网页 App 场景，不用进应用商店，也不用记密码。"
        />

        <GlassCard>
          <div className="stack-sm">
            <div>
              <p className="eyebrow">登录方式</p>
              <h3 className="card-title">发一封登录链接给自己</h3>
              <p className="card-copy">如果你准备在 iPhone 安装版里用，就在 iPhone 上打开那封邮件里的登录链接。</p>
            </div>
            <label className="field">
              <span>邮箱</span>
              <input value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="you@example.com" type="email" />
            </label>
            <div className="cta-row">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  if (!authEmail.trim()) {
                    return;
                  }
                  void requestMagicLink(authEmail);
                }}
              >
                发送登录链接
              </button>
              {(authNotice || errorMessage) ? <span className="muted-copy">{errorMessage ?? authNotice}</span> : null}
            </div>
          </div>
        </GlassCard>

        <div className="feature-grid feature-grid--three">
          <GlassCard>
            <p className="eyebrow">邀请码</p>
            <h3 className="card-title">两个人绑定到同一座岛</h3>
            <p className="card-copy">一方创建小岛，另一方输入 6 位邀请码，就会进入同一条双人时间线。</p>
          </GlassCard>
          <GlassCard>
            <p className="eyebrow">云端同步</p>
            <h3 className="card-title">照片、夸夸和打卡都能同步</h3>
            <p className="card-copy">你们的互动、便签、连续记录和装饰解锁，都会一起留在云端时间线里。</p>
          </GlassCard>
          <GlassCard>
            <p className="eyebrow">可安装</p>
            <h3 className="card-title">装到主屏幕后，它就像你们的专属小岛</h3>
            <p className="card-copy">上线后用 Safari 打开一次，再添加到主屏幕，就能像 App 一样随手进入。</p>
          </GlassCard>
        </div>
      </section>
    );
  }

  if (!state) {
    return (
      <section className="page-stack">
        <PageHeader
          kicker="绑定关系"
          title="创建或加入你们的恋恋岛"
          subtitle="你已经登录成功。下一步只剩两种：生成邀请码，或输入对方的邀请码。"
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
          <div className="card-row card-row--spread card-row--wrap">
            <div>
              <p className="eyebrow">当前账号</p>
              <h3 className="card-title">{session.user.email}</h3>
              <p className="card-copy">同步状态：{formatSyncStatus(syncStatus)}</p>
            </div>
          </div>
        </GlassCard>

        <div className="feature-grid feature-grid--two">
          <GlassCard>
            <p className="eyebrow">创建情侣小岛</p>
            <h3 className="card-title">先把邀请暗号生出来</h3>
            <div className="form-grid">
              <label className="field">
                <span>你的昵称</span>
                <input value={createNicknameValue} onChange={(event) => setCreateForm({ ...createForm, nickname: event.target.value })} placeholder="你的名字" />
              </label>
              <label className="field">
                <span>另一半昵称</span>
                <input value={createForm.partnerName} onChange={(event) => setCreateForm({ ...createForm, partnerName: event.target.value })} placeholder="TA 的名字" />
              </label>
              <label className="field">
                <span>每人每周目标</span>
                <input type="number" min={2} max={7} value={createForm.weeklyWorkoutGoal} onChange={(event) => setCreateForm({ ...createForm, weeklyWorkoutGoal: Number(event.target.value) || 4 })} />
              </label>
              <label className="field">
                <span>每日步数目标</span>
                <input type="number" min={3000} max={20000} step={500} value={createForm.dailyStepGoal} onChange={(event) => setCreateForm({ ...createForm, dailyStepGoal: Number(event.target.value) || 8000 })} />
              </label>
            </div>
            <div className="cta-row">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  const nickname = createNicknameValue.trim();
                  if (!nickname || !createForm.partnerName.trim()) {
                    return;
                  }
                  void createCouple({ ...createForm, nickname });
                }}
              >
                创建并生成邀请码
              </button>
            </div>
          </GlassCard>

          <GlassCard>
            <p className="eyebrow">输入邀请码</p>
            <h3 className="card-title">加入对方已经建好的小岛</h3>
            <div className="form-grid">
              <label className="field">
                <span>你的昵称</span>
                <input value={joinNicknameValue} onChange={(event) => setJoinForm({ ...joinForm, nickname: event.target.value })} placeholder="你的名字" />
              </label>
              <label className="field">
                <span>邀请码</span>
                <input value={joinForm.inviteCode} onChange={(event) => setJoinForm({ ...joinForm, inviteCode: event.target.value.toUpperCase() })} placeholder="ABC123" maxLength={6} />
              </label>
            </div>
            <div className="cta-row">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  const nickname = joinNicknameValue.trim();
                  if (!nickname || !joinForm.inviteCode.trim()) {
                    return;
                  }
                  void joinCouple({ ...joinForm, nickname });
                }}
              >
                加入恋恋岛
              </button>
            </div>
          </GlassCard>
        </div>
      </section>
    );
  }

  return (
    <section className="page-stack">
      <IslandDashboard
        stateModeLabel={state.partnerJoined ? '云端恋恋岛' : '等待另一半上岛'}
        latest={latest}
        onCopyCode={async () => {
          await navigator.clipboard.writeText(state.coupleCode);
          setCopyNotice('邀请码已复制，快发给 TA。');
        }}
        onSendCelebrate={() => void sendInteraction('celebrate', '今天也有在认真为我们发光。')}
        onSendNudge={() => void sendInteraction('nudge', '来嘛，动一动，今晚的小岛会更亮。')}
        onPreviewPartner={() => undefined}
        message={errorMessage ?? authNotice ?? copyNotice}
        onDismissMessage={() => {
          clearMessages();
          setCopyNotice(null);
        }}
      />
    </section>
  );
}

function IslandDashboard({
  stateModeLabel,
  latest,
  onCopyCode,
  onSendNudge,
  onSendCelebrate,
  onPreviewPartner,
  message,
  onDismissMessage,
}: {
  stateModeLabel: string;
  latest: LatestCheckIn;
  onCopyCode: () => Promise<void>;
  onSendNudge: () => void;
  onSendCelebrate: () => void;
  onPreviewPartner: () => void;
  message: string | null;
  onDismissMessage: () => void;
}) {
  const { state, syncStatus } = useAppState();

  if (!state) {
    return null;
  }

  const youDone = didCompleteToday(state, state.currentUser.id);
  const partnerDone = didCompleteToday(state, state.partner.id);
  const duoScore = (youDone ? 50 : 0) + (partnerDone ? 50 : 0);
  const duoHeadline = !state.partnerJoined
    ? '把邀请码发给 TA，你们的恋恋岛就能开始同步。'
    : duoScore === 100
      ? '今天是双向发光日，整座岛都已经切到满格晴朗。'
      : duoScore === 50
        ? youDone
          ? `你已经先点亮了今天，等 ${state.partner.nickname} 来接住这份心动。`
          : `${state.partner.nickname} 已经先亮灯了，现在轮到你回应。`
        : '今天还没亮灯，一次小运动就会让恋爱天气变好。';
  const duoSubcopy = !state.partnerJoined
    ? `当前邀请码是 ${state.coupleCode}。复制后发给 ${state.partner.nickname}，TA 就能进入同一条双人时间线。`
    : `当前${formatSyncStatus(syncStatus)}。你们的打卡、照片、夸夸和每日提醒都会留在这座小岛上。`;
  const tonightTitle = !state.partnerJoined
    ? '把暗号发给 TA'
    : duoScore === 100
      ? '今晚适合互相夸夸'
      : duoScore === 50
        ? '今晚再补一盏灯'
        : '先约一个十分钟';
  const tonightCopy = !state.partnerJoined
    ? `邀请码 ${state.coupleCode} 已经备好了，复制给 ${state.partner.nickname}，TA 一上岛就能看到你已经替这段关系按下开始键。`
    : duoScore === 100
      ? '今天已经双向发光了，试试互留一句“我有认真看到你的坚持”。'
      : duoScore === 50
        ? youDone
          ? `你已经先完成了，等 ${state.partner.nickname} 补上一条，今天就会被收藏成双人完成日。`
          : `${state.partner.nickname} 已经先亮灯了，你补上一条记录，今天就会从普通一天变成双人晴天。`
        : '今天不用很猛，哪怕一起做个十分钟拉伸，也足够把这座岛从安静推到有光。';
  const keepsakeTitle = latest ? `收藏今天的「${latest.templateTitle}」` : '等第一条回忆落下';
  const keepsakeCopy = latest
    ? latest.note || '这条打卡还没写便签，但照片、时长和动作已经先替今天留了档。'
    : '第一条打卡会出现在这里，变成你们共享时间线的开场白。';
  const rewardTitle = state.partnerJoined ? '本周甜头' : '双人奖励待解锁';
  const rewardCopy = state.partnerJoined
    ? `本周挑战奖励是「${state.weeklyChallenge.rewardTitle}」，当前进度 ${state.weeklyChallenge.completedCount}/${state.weeklyChallenge.requiredCount}。`
    : '等另一半输入邀请码后，双人挑战、情侣装饰和每周小结才会一起开始累计。';

  return (
    <>
      {message ? (
        <GlassCard>
          <div className="card-row card-row--spread card-row--wrap">
            <p className="card-copy">{message}</p>
            <button type="button" className="ghost-button" onClick={onDismissMessage}>
              收起
            </button>
          </div>
        </GlassCard>
      ) : null}

      <PageHeader
        kicker={stateModeLabel}
        title="把今天的运动，变成你们的恋爱天气"
        subtitle={state.partnerJoined ? '你们任意一人先开始，小岛就会有光；两个人都完成，当天就会变成最甜的双向晴天。' : '小岛已经建好了，现在把邀请码发给 TA，让你们开始写同一份双人日记。'}
      />

      <GlassCard className="duo-banner">
        <div className="card-row card-row--spread card-row--wrap">
          <div>
            <p className="eyebrow">今日默契</p>
            <h3 className="card-title">{duoHeadline}</h3>
            <p className="card-copy">{duoSubcopy}</p>
          </div>
          <div className="action-row">
            <button type="button" className="secondary-button" onClick={() => void onCopyCode()}>
              复制邀请码
            </button>
            {state.appMode === 'demo' ? (
              <button type="button" className="ghost-button" onClick={onPreviewPartner}>
                模拟 TA 也完成
              </button>
            ) : null}
          </div>
        </div>
        <div className="duo-stats">
          <div className="duo-stat">
            <span>今日默契值</span>
            <strong>{duoScore} 分</strong>
          </div>
          <div className="duo-stat">
            <span>邀请码</span>
            <strong>{state.coupleCode}</strong>
          </div>
          <div className="duo-stat">
            <span>连续发光</span>
            <strong>{state.weeklyReport.currentStreak} 天</strong>
          </div>
          <div className="duo-stat">
            <span>本周打卡</span>
            <strong>{state.weeklyReport.totalSessions} 次</strong>
          </div>
        </div>
      </GlassCard>

      <IslandScene
        level={state.island.level}
        energy={state.island.currentEnergy}
        nextLevelEnergy={state.island.nextLevelEnergy}
        weather={state.island.weather}
        companionMood={state.island.companionMood}
        youDone={youDone}
        partnerDone={partnerDone}
        yourName={state.currentUser.nickname}
        partnerName={state.partner.nickname}
        unlockedDecorations={state.island.unlockedDecorations}
      />

      <div className="feature-grid feature-grid--two">
        <MetricRing title={state.currentUser.nickname} subtitle="今日亮灯" value={minutesToday(state, state.currentUser.id) / 30} accent="var(--coral)" />
        <MetricRing title={state.partner.nickname} subtitle="今日亮灯" value={minutesToday(state, state.partner.id) / 30} accent="var(--ocean)" />
      </div>

      <div className="feature-grid feature-grid--three">
        <GlassCard className="story-card story-card--rose">
          <p className="eyebrow">今晚约定</p>
          <h3 className="card-title">{tonightTitle}</h3>
          <p className="card-copy">{tonightCopy}</p>
        </GlassCard>
        <GlassCard className="story-card story-card--sun">
          <p className="eyebrow">今日收藏</p>
          <h3 className="card-title">{keepsakeTitle}</h3>
          <p className="card-copy">{keepsakeCopy}</p>
        </GlassCard>
        <GlassCard className="story-card story-card--foam">
          <p className="eyebrow">{rewardTitle}</p>
          <h3 className="card-title">{state.weeklyChallenge.rewardTitle}</h3>
          <p className="card-copy">{rewardCopy}</p>
        </GlassCard>
      </div>

      {state.partnerJoined ? (
        <GlassCard>
          <div className="card-row card-row--spread card-row--wrap">
            <div>
              <p className="eyebrow">贴贴反馈</p>
              <h3 className="card-title">来一句不尴尬的互动</h3>
            </div>
            <div className="action-row">
              <button className="secondary-button" onClick={onSendNudge}>发个提醒</button>
              <button className="secondary-button" onClick={onSendCelebrate}>发个夸夸</button>
            </div>
          </div>
        </GlassCard>
      ) : null}

      <div className="feature-grid feature-grid--two">
        <GlassCard>
          <p className="eyebrow">一起养岛</p>
          <div className="stack-sm">
            {state.goals.map((goal) => (
              <div key={goal.id} className="goal-block">
                <div className="card-row card-row--spread">
                  <div>
                    <strong>{goal.title}</strong>
                    <p className="muted-copy">{goal.detail}</p>
                  </div>
                  <strong>{goal.progress}/{goal.target}</strong>
                </div>
                <div className="meter meter--soft">
                  <div className="meter__fill" style={{ width: `${Math.min(goal.progress / goal.target, 1) * 100}%`, background: goal.accent }} />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <p className="eyebrow">最近一条心动记录</p>
          {latest ? (
            <>
              {latest.photoUrl ? <img className="checkin-photo" src={latest.photoUrl} alt="最近一次打卡照片" /> : null}
              <h3 className="card-title">{latest.templateTitle}</h3>
              <p className="card-copy">{latest.note || '还没写便签，但小岛已经替你们记住这次努力了。'}</p>
              <div className="tag-row">
                <span className="tag">{latest.durationMin} 分钟</span>
                <span className="tag">{latest.steps} 步</span>
                <span className="tag">{latest.calories} 千卡</span>
              </div>
            </>
          ) : (
            <p className="card-copy">还没有打卡。你们的第一条记录会把今天正式写进这座岛。</p>
          )}
        </GlassCard>
      </div>

      <GlassCard>
        <div className="card-row card-row--spread card-row--wrap">
          <div>
            <p className="eyebrow">本周恋爱周报</p>
            <h3 className="card-title">{percent(state.weeklyReport.teamCompletionRate)} 双人目标达成</h3>
            <p className="card-copy">{state.weeklyReport.summary}</p>
          </div>
          <div className="tag-row">
            <span className="tag">最佳发光日：{state.weeklyReport.bestDayLabel}</span>
            <span className="tag">连续发光：{state.weeklyReport.currentStreak} 天</span>
          </div>
        </div>
      </GlassCard>
    </>
  );
}

function LoadingCard() {
  return (
    <section className="page-stack">
      <GlassCard>
        <p className="eyebrow">加载中</p>
        <h3 className="card-title">正在打开你们的小岛...</h3>
      </GlassCard>
    </section>
  );
}
