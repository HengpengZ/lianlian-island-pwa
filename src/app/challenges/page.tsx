'use client';

import { GlassCard } from '@/components/glass-card';
import { PageHeader } from '@/components/page-header';
import { useAppState } from '@/lib/app-state';

export default function ChallengesPage() {
  const { ready, state, completeQuest, sendInteraction, simulatePartnerCheckIn } = useAppState();

  if (!ready) {
    return null;
  }

  if (!state) {
    return (
      <section className="page-stack">
        <PageHeader kicker="还没有小岛" title="先去首页完成情侣绑定" subtitle="建好恋恋岛以后，这里的双人挑战才会亮起来。" />
      </section>
    );
  }

  return (
    <section className="page-stack">
      <PageHeader
        kicker="今日默契挑战"
        title="把坚持做成一点情侣小游戏"
        subtitle="比冷冰冰的目标更重要的，是让你们愿意每天回来看看这座岛今天有没有变亮。"
      />

      <GlassCard>
        <div className="card-row card-row--spread card-row--wrap">
          <div>
            <p className="eyebrow">本周双人挑战</p>
            <h3 className="card-title">{state.weeklyChallenge.title}</h3>
            <p className="card-copy">{state.weeklyChallenge.subtitle}</p>
          </div>
          <div className="pill">奖励：{state.weeklyChallenge.rewardTitle}</div>
        </div>
        <div className="meter meter--soft">
          <div className="meter__fill" style={{ width: `${Math.min(state.weeklyChallenge.completedCount / state.weeklyChallenge.requiredCount, 1) * 100}%` }} />
        </div>
        <p className="muted-copy">本周已完成 {state.weeklyChallenge.completedCount}/{state.weeklyChallenge.requiredCount} 次。</p>
      </GlassCard>

      <div className="feature-grid feature-grid--two">
        {state.dailyQuests.map((quest) => (
          <GlassCard key={quest.id}>
            <p className="eyebrow">今日任务</p>
            <h3 className="card-title">{quest.title}</h3>
            <p className="card-copy">{quest.subtitle}</p>
            <div className="card-row card-row--spread card-row--wrap">
              <span className="tag">+{quest.energyReward} 能量</span>
              {quest.isCompleted ? (
                <span className="pill pill--success">已完成</span>
              ) : quest.manual ? (
                <button type="button" className="secondary-button" onClick={() => void completeQuest(quest.key)}>
                  标记完成
                </button>
              ) : (
                <span className="muted-copy">满足条件后自动完成</span>
              )}
            </div>
          </GlassCard>
        ))}
      </div>

      <GlassCard>
        <div className="card-row card-row--spread card-row--wrap">
          <div>
            <p className="eyebrow">轻一点的提醒</p>
            <h3 className="card-title">让挑战有情绪，不要有惩罚感</h3>
          </div>
          <div className="action-row">
            {state.partnerJoined ? (
              <button className="secondary-button" onClick={() => void sendInteraction('nudge', '再动一小会儿，我们就离奖励更近了。')}>发个提醒</button>
            ) : null}
            {state.appMode === 'demo' ? (
              <button className="ghost-button" onClick={() => void simulatePartnerCheckIn()}>模拟双人完成</button>
            ) : null}
          </div>
        </div>
      </GlassCard>

      <GlassCard>
        <p className="eyebrow">已解锁的双人装饰</p>
        <div className="tag-row">
          {(state.island.unlockedDecorations.length ? state.island.unlockedDecorations : ['升到 Lv.2 后解锁第一件双人装饰']).map((item) => (
            <span key={item} className="tag">{item}</span>
          ))}
        </div>
      </GlassCard>
    </section>
  );
}
