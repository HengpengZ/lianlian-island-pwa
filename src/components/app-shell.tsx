'use client';

import type { ReactNode } from 'react';

import { useAppState } from '@/lib/app-state';

import { BottomNav } from './bottom-nav';
import { InstallHint } from './install-hint';
import { ServiceWorkerRegister } from './service-worker-register';

function buildStatusLabel(input: {
  supabaseConfigured: boolean;
  syncStatus: string;
  sessionEmail?: string;
}) {
  if (!input.supabaseConfigured) {
    return '本地演示';
  }
  if (!input.sessionEmail) {
    return '等待登录';
  }
  if (input.syncStatus === 'syncing') {
    return '同步中';
  }
  if (input.syncStatus === 'error') {
    return '同步异常';
  }
  return '云端在线';
}

export function AppShell({ children }: { children: ReactNode }) {
  const { supabaseConfigured, session, syncStatus } = useAppState();
  const statusLabel = buildStatusLabel({
    supabaseConfigured,
    syncStatus,
    sessionEmail: session?.user.email,
  });

  return (
    <div className="ambient-canvas">
      <div className="ambient-orb ambient-orb--left" />
      <div className="ambient-orb ambient-orb--right" />
      <div className="ambient-grid" />
      <div className="shell">
        <header className="topbar">
          <div>
            <p className="eyebrow">情侣陪伴式运动记录</p>
            <h1 className="brand-mark">恋恋岛</h1>
            <p className="brand-script">把运动写成你们的恋爱日记</p>
          </div>
          <div className="topbar__chip">{statusLabel}</div>
        </header>
        <InstallHint />
        <main className="shell__content">{children}</main>
        <BottomNav />
      </div>
      <ServiceWorkerRegister />
    </div>
  );
}
