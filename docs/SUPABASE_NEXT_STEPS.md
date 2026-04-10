# 当前后端状态

这份项目已经不是“只做了本地假数据”的脚手架，代码层面的云端链路已经接好了。

## 已完成

- 邮箱 Magic Link 登录
- 情侣邀请码建联
- 打卡 / 互动 / 每日任务 / 提醒设置的 Supabase 同步
- 打卡图片上传到 Supabase Storage
- Supabase Realtime 自动刷新
- Web Push 订阅入库
- Vercel Cron 定时提醒接口

## 现在只剩运维落地

1. 创建 Supabase 项目
2. 执行 [`supabase/schema.sql`](../supabase/schema.sql)
3. 把 `.env.local` 里的 3 个 Supabase API 参数补上
4. 部署到 Vercel，并同步环境变量
5. 在 iPhone 安装版 PWA 里验证推送提醒

## 项目里已经替你落好的参数

- 本地 `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- 一组本地可用的 VAPID key
- 一条本地 `CRON_SECRET`

也就是说，当前真正还缺的只有：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
