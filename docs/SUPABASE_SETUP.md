# Supabase 落地步骤

## 1. 创建项目

- 在 Supabase 新建一个项目。
- 区域按你自己的网络情况选即可，这个项目本身没有写死区域依赖。
- 项目创建完成后，后面会用到 `Project Settings -> API` 里的 3 个值。

## 2. 打开 Auth 并配置跳转地址

这个项目的登录方式是邮箱 Magic Link，前端实际回跳地址就是站点根路径，不需要单独的 `/auth/callback`。

- 在 `Authentication -> Providers -> Email` 打开 Email 登录。
- 打开 Magic Link。
- 在 `Authentication -> URL Configuration` 里配置：
  - `Site URL`: 本地开发先填 `http://localhost:3000`
  - `Redirect URLs`: 至少加上 `http://localhost:3000`
  - 如果要部署，再额外加上你的线上域名，例如 `https://your-app.vercel.app`

## 3. 执行 SQL Schema

- 打开 `SQL Editor`
- 粘贴整个 [`supabase/schema.sql`](../supabase/schema.sql)
- 直接运行

这份 SQL 现在已经按本项目做成了“可重复执行”的版本，核心对象包括：

- 表：`profiles`、`couples`、`couple_members`、`workout_templates`、`workout_checkins`
- 表：`interactions`、`daily_quest_completions`、`push_subscriptions`
- RPC：`create_couple`、`join_couple_by_code`
- 存储桶：`checkin-photos`
- 全套 RLS policy

其中 `create_couple` 会自动插入这 4 个中文模板：

- `晨光慢跑`
- `客厅燃脂`
- `晚安拉伸`
- `双曲连跳`

## 4. 核对 Storage

Schema 会自动创建公开桶 `checkin-photos`。

前端上传路径固定是：

- `<couple_id>/<user_id>/<uuid>.<ext>`

也就是：

- 第一层目录一定是 `couple_id`
- 第二层目录一定是 `user_id`

这和 `storage.objects` 的 policy 是一一对应的，不要改路径层级。

## 5. 填 `.env.local`

项目根目录现在已经补了一份 [`/.env.local`](../.env.local)。

当前已经真实落进去的参数：

- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- 一组本地可用的 `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- 一组本地可用的 `VAPID_PRIVATE_KEY`
- 一条本地 `CRON_SECRET`

你还需要从 `Project Settings -> API` 复制这 3 项：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

如果你更想自己重新生成 VAPID Key，可以执行：

```bash
.\node_modules\.bin\web-push.cmd generate-vapid-keys
```

然后替换：

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`

`VAPID_CONTACT_EMAIL` 也建议换成你自己的邮箱。

## 6. 线上部署时要同步改的参数

部署到 Vercel 后，把线上环境变量也同步一份，并把：

- `NEXT_PUBLIC_APP_URL`

改成你的线上域名，例如：

```env
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
```

同时把这个线上域名补回 Supabase 的：

- `Authentication -> URL Configuration -> Site URL`
- `Authentication -> URL Configuration -> Redirect URLs`

## 7. 定时提醒如何验证

Vercel cron 会命中：

- `/api/cron/reminders`

本地想手动测一次，可以带上 `.env.local` 里的 `CRON_SECRET` 请求这个地址。

真正发送提醒前，要同时满足：

- iPhone 上用 Safari 打开
- 已 `添加到主屏幕`
- 以 Web App 方式打开
- 已授权通知
- 已在“我们”页打开推送提醒

缺任何一项，云同步仍然正常，但定时提醒不会出现。
