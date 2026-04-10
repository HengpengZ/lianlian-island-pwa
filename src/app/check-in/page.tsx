'use client';
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { GlassCard } from '@/components/glass-card';
import { PageHeader } from '@/components/page-header';
import { useAppState } from '@/lib/app-state';
import { moodMeta } from '@/lib/helpers';
import type { CheckInDraft } from '@/lib/types';

export default function CheckInPage() {
  const router = useRouter();
  const { ready, state, submitCheckIn, simulatePartnerCheckIn } = useAppState();
  const [isSaving, setIsSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [draft, setDraft] = useState<CheckInDraft>({
    templateId: '',
    durationMin: 30,
    calories: 180,
    steps: 2400,
    note: '',
    mood: 'proud',
  });

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null);
      return;
    }

    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const selectedTemplateId = useMemo(() => draft.templateId || state?.templates[0]?.id || '', [draft.templateId, state?.templates]);

  if (!ready) {
    return null;
  }

  if (!state) {
    return (
      <section className="page-stack">
        <PageHeader kicker="还没有小岛" title="先去首页建好你们的恋恋岛" subtitle="先完成登录和情侣绑定，再回来写今天的打卡。" />
      </section>
    );
  }

  const partnerName = state.partner.nickname;

  return (
    <section className="page-stack">
      <PageHeader
        kicker="今日打卡"
        title={`把今天的心情寄给 ${partnerName}`}
        subtitle={state.appMode === 'cloud' ? '这条记录会写进云端小岛，照片也会同步给对方。' : '本地演示版保留手动流程，这样在当前浏览器和 iPhone Safari 上都更稳定。'}
      />

      <GlassCard>
        <p className="eyebrow">今天想留下哪种发光方式</p>
        <div className="template-grid">
          {state.templates.map((template) => (
            <button
              key={template.id}
              type="button"
              className={selectedTemplateId === template.id ? 'template-card is-active' : 'template-card'}
              onClick={() => setDraft({ ...draft, templateId: template.id, durationMin: template.durationMin })}
            >
              <span className="template-card__icon">{template.symbol}</span>
              <strong>{template.title}</strong>
              <small>{template.durationMin} 分钟</small>
            </button>
          ))}
        </div>
      </GlassCard>

      <div className="feature-grid feature-grid--two">
        <GlassCard>
          <p className="eyebrow">记录一下今天</p>
          <div className="form-grid">
            <label className="field">
              <span>时长（分钟）</span>
              <input type="number" min={5} max={180} value={draft.durationMin} onChange={(event) => setDraft({ ...draft, durationMin: Number(event.target.value) || 0 })} />
            </label>
            <label className="field">
              <span>消耗（千卡）</span>
              <input type="number" min={0} max={2000} value={draft.calories} onChange={(event) => setDraft({ ...draft, calories: Number(event.target.value) || 0 })} />
            </label>
            <label className="field">
              <span>步数</span>
              <input type="number" min={0} max={50000} value={draft.steps} onChange={(event) => setDraft({ ...draft, steps: Number(event.target.value) || 0 })} />
            </label>
          </div>
        </GlassCard>

        <GlassCard>
          <p className="eyebrow">今天是什么状态</p>
          <div className="chip-grid">
            {Object.entries(moodMeta).map(([key, value]) => (
              <button
                key={key}
                type="button"
                className={draft.mood === key ? 'mood-chip is-active' : 'mood-chip'}
                onClick={() => setDraft({ ...draft, mood: key as CheckInDraft['mood'] })}
              >
                <span>{value.badge}</span>
                <span>{value.label}</span>
              </button>
            ))}
          </div>
          <p className="muted-copy">网页 App 暂时拿不到系统健康数据的原生权限，所以这里保留手动打卡，让每条记录都更像写给另一半的小便签。</p>
        </GlassCard>
      </div>

      <GlassCard>
        <label className="field">
          <span>想留给 {partnerName} 的一句话</span>
          <textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} rows={5} placeholder="比如：今天前半段超想偷懒，但想到你会看，就还是认真做完了。" />
        </label>
      </GlassCard>

      <GlassCard>
        <div className="card-row card-row--spread card-row--wrap">
          <div>
            <p className="eyebrow">照片存档</p>
            <h3 className="card-title">可选，但会让回忆更真实</h3>
            <p className="card-copy">可以上传跑步机面板、瑜伽垫、健身房镜子，或者任何能让这条记录更像“你今天真的来过”的证据。</p>
          </div>
          <label className="secondary-button file-button">
            <input type="file" accept="image/*" onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)} hidden />
            选择照片
          </label>
        </div>
        {photoPreview ? <img className="checkin-photo" src={photoPreview} alt="打卡照片预览" /> : null}
      </GlassCard>

      <div className="cta-row">
        <button
          type="button"
          className="primary-button"
          disabled={!selectedTemplateId || isSaving}
          onClick={async () => {
            try {
              setIsSaving(true);
              await submitCheckIn({ ...draft, templateId: selectedTemplateId }, photoFile);
              router.push('/');
            } finally {
              setIsSaving(false);
            }
          }}
        >
          {isSaving ? '保存中...' : '写进恋恋岛'}
        </button>
        {state.appMode === 'demo' ? (
          <button type="button" className="ghost-button" onClick={() => void simulatePartnerCheckIn()}>
            模拟 TA 也完成
          </button>
        ) : null}
      </div>
    </section>
  );
}
