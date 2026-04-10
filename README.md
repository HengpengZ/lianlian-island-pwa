# 恋恋岛 PWA

一款偏情侣关系感的双人运动打卡 PWA，支持 iPhone 安装、Windows 开发，并通过 Supabase 做云同步。

## 技术栈

- Next.js App Router
- TypeScript
- 自定义 CSS + PWA manifest + service worker
- Supabase Auth / Database / Realtime / Storage
- Web Push + Vercel Cron 定时提醒

## 当前功能

- 邮箱 Magic Link 登录
- 邀请码绑定情侣关系
- 双人共享小岛首页
- 手动运动打卡，支持上传照片
- 打卡 / 互动 / 任务 / 提醒设置云同步
- Supabase Realtime 实时刷新
- iPhone 安装为网页 App
- 已部署环境下的定时推送提醒
- 未配置 Supabase 时自动退回本地 Demo 模式

## 本地启动

```bash
npm install --ignore-scripts --cache .npm-cache
npm run dev
```

打开 `http://localhost:3000`。

## 环境变量

项目根目录已经补了一份 `.env.local`，里面已经落好了：

- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- 一组本地 VAPID key
- 一条本地 `CRON_SECRET`

现在真正还需要你手动补的只有 3 项 Supabase 参数：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

如果这 3 项为空，应用会自动回退到本地 Demo 小岛。

## Supabase 落地

1. 创建 Supabase 项目
2. 打开 Email / Magic Link 登录
3. 在 SQL Editor 运行 [`supabase/schema.sql`](./supabase/schema.sql)
4. 在 `Project Settings -> API` 复制 3 个 API 参数填入 `.env.local`
5. 在 Auth URL 配置里加入 `http://localhost:3000`
6. 详细步骤见 [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md)

## 部署到 Vercel

1. 把项目推到 GitHub
2. 在 Vercel 导入仓库
3. 同步所有环境变量
4. 把 `NEXT_PUBLIC_APP_URL` 改成线上域名
5. 部署

[`vercel.json`](./vercel.json) 里已经配置了每 15 分钟执行一次：

- `/api/cron/reminders`

如果你使用的是 Vercel Hobby 计划，Cron 频率限制可能更严格，必要时自行调整。

## iPhone 安装

1. 在 iPhone Safari 打开线上地址
2. 点“分享”
3. 点“添加到主屏幕”
4. 如果 Safari 提示，选择“作为网页 App 打开”
5. 进入安装版后授权通知

## 验证命令

```bash
npm run lint
./node_modules/.bin/tsc.cmd --noEmit
npm run build
```

说明：这里默认走 webpack 模式，因为这个 Windows 沙箱里 Turbopack 对项目根目录外的文件权限处理不稳定。
