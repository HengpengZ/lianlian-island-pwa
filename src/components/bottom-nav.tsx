'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  { href: '/', label: '小岛', badge: '岛' },
  { href: '/check-in', label: '打卡', badge: '记' },
  { href: '/challenges', label: '默契', badge: '双' },
  { href: '/us', label: '我们', badge: '恋' },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="bottom-nav" aria-label="主导航">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link key={item.href} href={item.href} className={active ? 'bottom-nav__item is-active' : 'bottom-nav__item'}>
            <span className="bottom-nav__emoji">{item.badge}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
