create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  accent text not null default '#F48D7A',
  partner_alerts boolean not null default true,
  weekly_summary boolean not null default true,
  browser_notifications boolean not null default false,
  daily_reminder boolean not null default true,
  reminder_hour integer not null default 20 check (reminder_hour between 0 and 23),
  reminder_minute integer not null default 30 check (reminder_minute between 0 and 59),
  timezone text not null default 'Asia/Shanghai',
  last_daily_reminder_on date,
  last_weekly_summary_on date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  pending_partner_name text,
  weekly_workout_goal_each integer not null default 4 check (weekly_workout_goal_each between 2 and 14),
  daily_step_goal integer not null default 8000 check (daily_step_goal between 1000 and 50000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (couple_id, user_id),
  unique (user_id)
);

create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null check (category in ('cardio', 'strength', 'mobility', 'home')),
  duration_min integer not null check (duration_min between 5 and 240),
  energy_reward integer not null default 18,
  symbol text not null default 'MOVE',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.workout_checkins (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null references public.workout_templates(id) on delete restrict,
  duration_min integer not null check (duration_min between 5 and 240),
  calories integer not null default 0,
  steps integer not null default 0,
  note text,
  mood text not null check (mood in ('firedUp', 'steady', 'cozy', 'playful', 'proud')),
  photo_path text,
  photo_url text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('like', 'comment', 'nudge', 'celebrate', 'confirm')),
  content text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.daily_quest_completions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_key text not null check (quest_key in ('move20', 'sendCheer', 'ritual')),
  completed_on date not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, quest_key, completed_on)
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time timestamptz,
  user_agent text,
  enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();

drop trigger if exists couples_set_updated_at on public.couples;
create trigger couples_set_updated_at
before update on public.couples
for each row execute procedure public.set_updated_at();

drop trigger if exists push_subscriptions_set_updated_at on public.push_subscriptions;
create trigger push_subscriptions_set_updated_at
before update on public.push_subscriptions
for each row execute procedure public.set_updated_at();

create or replace function public.generate_invite_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  is_taken boolean := true;
begin
  while is_taken loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, floor(random() * length(alphabet) + 1)::integer, 1);
    end loop;

    select exists(select 1 from public.couples where invite_code = code) into is_taken;
  end loop;

  return code;
end;
$$;

create or replace function public.create_couple(
  p_nickname text,
  p_partner_name text,
  p_weekly_workout_goal_each integer,
  p_daily_step_goal integer,
  p_timezone text default 'Asia/Shanghai'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_code text;
begin
  if v_user_id is null then
    raise exception '请先登录';
  end if;

  if exists(select 1 from public.couple_members where user_id = v_user_id) then
    raise exception '你已经加入过一座情侣小岛了';
  end if;

  insert into public.profiles (id, nickname, timezone)
  values (v_user_id, trim(p_nickname), coalesce(nullif(trim(p_timezone), ''), 'Asia/Shanghai'))
  on conflict (id) do update
    set nickname = excluded.nickname,
        timezone = excluded.timezone;

  v_code := public.generate_invite_code();

  insert into public.couples (
    invite_code,
    created_by,
    pending_partner_name,
    weekly_workout_goal_each,
    daily_step_goal
  )
  values (
    v_code,
    v_user_id,
    trim(p_partner_name),
    greatest(2, p_weekly_workout_goal_each),
    greatest(1000, p_daily_step_goal)
  )
  returning id into v_couple_id;

  insert into public.couple_members (couple_id, user_id)
  values (v_couple_id, v_user_id);

  insert into public.workout_templates (couple_id, created_by, title, category, duration_min, energy_reward, symbol, sort_order)
  values
    (v_couple_id, v_user_id, '晨光慢跑', 'cardio', 25, 22, '跑', 1),
    (v_couple_id, v_user_id, '客厅燃脂', 'strength', 35, 28, '燃', 2),
    (v_couple_id, v_user_id, '晚安拉伸', 'mobility', 20, 16, '柔', 3),
    (v_couple_id, v_user_id, '双曲连跳', 'home', 15, 14, '跳', 4);

  return jsonb_build_object(
    'couple_id', v_couple_id,
    'invite_code', v_code
  );
end;
$$;

create or replace function public.join_couple_by_code(
  p_invite_code text,
  p_nickname text,
  p_timezone text default 'Asia/Shanghai'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception '请先登录';
  end if;

  if exists(select 1 from public.couple_members where user_id = v_user_id) then
    raise exception '你已经加入过一座情侣小岛了';
  end if;

  select id into v_couple_id
  from public.couples
  where invite_code = upper(trim(p_invite_code))
  limit 1;

  if v_couple_id is null then
    raise exception '邀请码不存在';
  end if;

  select count(*) into v_member_count
  from public.couple_members
  where couple_id = v_couple_id;

  if v_member_count >= 2 then
    raise exception '这座小岛已经满员了';
  end if;

  insert into public.profiles (id, nickname, timezone)
  values (v_user_id, trim(p_nickname), coalesce(nullif(trim(p_timezone), ''), 'Asia/Shanghai'))
  on conflict (id) do update
    set nickname = excluded.nickname,
        timezone = excluded.timezone;

  insert into public.couple_members (couple_id, user_id)
  values (v_couple_id, v_user_id);

  update public.couples
  set pending_partner_name = null
  where id = v_couple_id;

  return jsonb_build_object(
    'couple_id', v_couple_id,
    'joined', true
  );
end;
$$;

create or replace function public.is_same_couple(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public.couple_members self_member
    join public.couple_members other_member
      on self_member.couple_id = other_member.couple_id
    where self_member.user_id = auth.uid()
      and other_member.user_id = target_user_id
  );
$$;

create or replace function public.is_couple_member(target_couple_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public.couple_members
    where couple_id = target_couple_id
      and user_id = auth.uid()
  );
$$;

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.workout_templates enable row level security;
alter table public.workout_checkins enable row level security;
alter table public.interactions enable row level security;
alter table public.daily_quest_completions enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select"
on public.profiles
for select
using (id = auth.uid() or public.is_same_couple(id));

drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert"
on public.profiles
for insert
with check (id = auth.uid());

drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update"
on public.profiles
for update
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "couples_select" on public.couples;
create policy "couples_select"
on public.couples
for select
using (public.is_couple_member(id));

drop policy if exists "couple_members_select" on public.couple_members;
create policy "couple_members_select"
on public.couple_members
for select
using (public.is_couple_member(couple_id));

drop policy if exists "templates_select" on public.workout_templates;
create policy "templates_select"
on public.workout_templates
for select
using (public.is_couple_member(couple_id));

drop policy if exists "checkins_select" on public.workout_checkins;
create policy "checkins_select"
on public.workout_checkins
for select
using (public.is_couple_member(couple_id));

drop policy if exists "checkins_insert" on public.workout_checkins;
create policy "checkins_insert"
on public.workout_checkins
for insert
with check (public.is_couple_member(couple_id) and user_id = auth.uid());

drop policy if exists "interactions_select" on public.interactions;
create policy "interactions_select"
on public.interactions
for select
using (public.is_couple_member(couple_id));

drop policy if exists "interactions_insert" on public.interactions;
create policy "interactions_insert"
on public.interactions
for insert
with check (public.is_couple_member(couple_id) and from_user_id = auth.uid());

drop policy if exists "quests_select" on public.daily_quest_completions;
create policy "quests_select"
on public.daily_quest_completions
for select
using (public.is_couple_member(couple_id));

drop policy if exists "quests_insert" on public.daily_quest_completions;
create policy "quests_insert"
on public.daily_quest_completions
for insert
with check (public.is_couple_member(couple_id) and user_id = auth.uid());

drop policy if exists "quests_update" on public.daily_quest_completions;
create policy "quests_update"
on public.daily_quest_completions
for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "push_select" on public.push_subscriptions;
create policy "push_select"
on public.push_subscriptions
for select
using (user_id = auth.uid());

drop policy if exists "push_insert" on public.push_subscriptions;
create policy "push_insert"
on public.push_subscriptions
for insert
with check (user_id = auth.uid() and public.is_couple_member(couple_id));

drop policy if exists "push_update" on public.push_subscriptions;
create policy "push_update"
on public.push_subscriptions
for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('checkin-photos', 'checkin-photos', true)
on conflict (id) do nothing;

drop policy if exists "checkin_photos_select" on storage.objects;
create policy "checkin_photos_select"
on storage.objects
for select
using (bucket_id = 'checkin-photos');

drop policy if exists "checkin_photos_insert" on storage.objects;
create policy "checkin_photos_insert"
on storage.objects
for insert
with check (
  bucket_id = 'checkin-photos'
  and exists (
    select 1
    from public.couple_members
    where user_id = auth.uid()
      and couple_id::text = (storage.foldername(name))[1]
  )
);

drop policy if exists "checkin_photos_update" on storage.objects;
create policy "checkin_photos_update"
on storage.objects
for update
using (
  bucket_id = 'checkin-photos'
  and exists (
    select 1
    from public.couple_members
    where user_id = auth.uid()
      and couple_id::text = (storage.foldername(name))[1]
  )
)
with check (
  bucket_id = 'checkin-photos'
  and exists (
    select 1
    from public.couple_members
    where user_id = auth.uid()
      and couple_id::text = (storage.foldername(name))[1]
  )
);
