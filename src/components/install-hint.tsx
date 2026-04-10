'use client';

import { useState } from 'react';

const DISMISS_KEY = 'lianlian-install-hint-dismissed';

function shouldShowHint(hidden: boolean) {
  if (hidden || typeof window === 'undefined') {
    return false;
  }

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const isiPhone = /iphone/i.test(window.navigator.userAgent);
  const isSafari = /^((?!chrome|android).)*safari/i.test(window.navigator.userAgent);

  return isiPhone && isSafari && !isStandalone;
}

export function InstallHint() {
  const [hidden, setHidden] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.localStorage.getItem(DISMISS_KEY) === 'true';
  });

  if (!shouldShowHint(hidden)) {
    return null;
  }

  return (
    <aside className="install-hint">
      <div>
        <strong>把恋恋岛添加到 iPhone 主屏幕。</strong>
        <p>在 Safari 点“分享”，再点“添加到主屏幕”，并尽量以网页 App 方式打开。</p>
      </div>
      <button
        type="button"
        className="ghost-button"
        onClick={() => {
          window.localStorage.setItem(DISMISS_KEY, 'true');
          setHidden(true);
        }}
      >
        收起
      </button>
    </aside>
  );
}
