
-- =========================================================
-- AUCTORA DATABASE
-- PostgreSQL / Supabase
-- =========================================================

create extension if not exists pgcrypto;

-- PROFILES

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- TASKS

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title varchar(160) not null,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_created_idx
on public.tasks(user_id, created_at desc);

-- WORKFLOWS

create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name varchar(100) not null,
  description text not null default '',
  status varchar(30) not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workflows_user_idx
on public.workflows(user_id, created_at desc);

-- MEMORIES

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists memories_user_idx
on public.memories(user_id, created_at desc);

-- CONVERSATIONS

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title varchar(200) not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role varchar(20) not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx
on public.messages(conversation_id, created_at);

-- SUBSCRIPTIONS

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  plan varchar(30) not null default 'free'
    check (plan in ('free', 'pro', 'business')),
  status varchar(40) not null default 'inactive',
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- STRIPE WEBHOOK EVENT LOG
-- Unique event IDs prevent processing the same event twice.

create table if not exists public.webhook_events (
  id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

-- DOCUMENT METADATA

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

-- AUTOMATION EXECUTIONS

create table if not exists public.workflow_runs (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status varchar(30) not null default 'pending',
  started_at timestamptz,
  finished_at timestamptz,
  error_message text,
  created_at timestamptz not null default now()
);

-- UPDATED_AT TRIGGER

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists tasks_updated_at on public.tasks;
create trigger tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

drop trigger if exists workflows_updated_at on public.workflows;
create trigger workflows_updated_at
before update on public.workflows
for each row execute function public.set_updated_at();

drop trigger if exists subscriptions_updated_at on public.subscriptions;
create trigger subscriptions_updated_at
before update on public.subscriptions
for each row execute function public.set_updated_at();

-- AUTOMATIC PROFILE CREATION

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ROW LEVEL SECURITY

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.workflows enable row level security;
alter table public.memories enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.subscriptions enable row level security;
alter table public.documents enable row level security;
alter table public.workflow_runs enable row level security;
alter table public.webhook_events enable row level security;

-- Profiles

create policy "Users can read their own profile"
on public.profiles for select
to authenticated
using (auth.uid() = id);

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Tasks

create policy "Users can read their own tasks"
on public.tasks for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own tasks"
on public.tasks for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own tasks"
on public.tasks for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own tasks"
on public.tasks for delete
to authenticated
using (auth.uid() = user_id);

-- Workflows

create policy "Users can read their own workflows"
on public.workflows for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own workflows"
on public.workflows for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own workflows"
on public.workflows for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own workflows"
on public.workflows for delete
to authenticated
using (auth.uid() = user_id);

-- Memories

create policy "Users can read their own memories"
on public.memories for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can delete their own memories"
on public.memories for delete
to authenticated
using (auth.uid() = user_id);

-- Conversations

create policy "Users can read their own conversations"
on public.conversations for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own conversations"
on public.conversations for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can delete their own conversations"
on public.conversations for delete
to authenticated
using (auth.uid() = user_id);

-- Messages

create policy "Users can read their own messages"
on public.messages for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own messages"
on public.messages for insert
to authenticated
with check (auth.uid() = user_id);

-- Subscriptions: users may read, but cannot change their plan.

create policy "Users can read their own subscription"
on public.subscriptions for select
to authenticated
using (auth.uid() = user_id);

-- Documents

create policy "Users can read their own documents"
on public.documents for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can delete their own documents"
on public.documents for delete
to authenticated
using (auth.uid() = user_id);

-- Workflow runs

create policy "Users can read their own workflow runs"
on public.workflow_runs for select
to authenticated
using (auth.uid() = user_id);
