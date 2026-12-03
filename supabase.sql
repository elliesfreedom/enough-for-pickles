-- enough for pickles? — run the whole script in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.households(
 id uuid primary key default gen_random_uuid(), name text not null,
 invite_code text not null unique default upper(substr(encode(gen_random_bytes(6),'hex'),1,8)),
 created_at timestamptz not null default now()
);
create table if not exists public.household_members(
 household_id uuid not null references public.households(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('owner','member')),
 created_at timestamptz not null default now(),
 primary key(household_id,user_id), unique(user_id)
);
create table if not exists public.transactions(
 id uuid primary key default gen_random_uuid(),
 household_id uuid not null references public.households(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 kind text not null check(kind in ('income','expense')),
 amount numeric(12,2) not null check(amount>0),
 category text not null, person text not null check(person in ('me','partner')),
 note text not null default '', created_at timestamptz not null default now()
);
create table if not exists public.credits(
 id uuid primary key default gen_random_uuid(),
 household_id uuid not null references public.households(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 name text not null, balance numeric(12,2) not null default 0 check(balance>=0),
 created_at timestamptz not null default now()
);
create or replace function public.is_household_member(hid uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.household_members where household_id=hid and user_id=auth.uid()) $$;
create or replace function public.create_household(house_name text)
returns text language plpgsql security definer set search_path=public
as $$
declare hid uuid; code text;
begin
 if auth.uid() is null then raise exception 'Нужно войти в аккаунт'; end if;
 if exists(select 1 from public.household_members where user_id=auth.uid()) then raise exception 'У вас уже есть общий бюджет'; end if;
 insert into public.households(name) values(coalesce(nullif(trim(house_name),''),'Наш семейный бюджет')) returning id,invite_code into hid,code;
 insert into public.household_members(household_id,user_id,role) values(hid,auth.uid(),'owner');
 return code;
end $$;
create or replace function public.join_household(invite_code text)
returns void language plpgsql security definer set search_path=public
as $$
declare hid uuid;
begin
 if auth.uid() is null then raise exception 'Нужно войти в аккаунт'; end if;
 if exists(select 1 from public.household_members where user_id=auth.uid()) then raise exception 'Ваш аккаунт уже состоит в бюджете'; end if;
 select id into hid from public.households where households.invite_code=upper(trim(join_household.invite_code));
 if hid is null then raise exception 'Неверный код приглашения'; end if;
 if (select count(*) from public.household_members where household_id=hid)>=2 then raise exception 'В этом бюджете уже два участника'; end if;
 insert into public.household_members(household_id,user_id,role) values(hid,auth.uid(),'member');
end $$;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.transactions enable row level security;
alter table public.credits enable row level security;
drop policy if exists "household read" on public.households;
create policy "household read" on public.households for select using(public.is_household_member(id));
drop policy if exists "members read" on public.household_members;
create policy "members read" on public.household_members for select using(public.is_household_member(household_id));
drop policy if exists "transactions read" on public.transactions;
create policy "transactions read" on public.transactions for select using(public.is_household_member(household_id));
drop policy if exists "transactions insert" on public.transactions;
create policy "transactions insert" on public.transactions for insert with check(public.is_household_member(household_id) and created_by=auth.uid());
drop policy if exists "transactions update" on public.transactions;
create policy "transactions update" on public.transactions for update using(public.is_household_member(household_id)) with check(public.is_household_member(household_id));
drop policy if exists "transactions delete" on public.transactions;
create policy "transactions delete" on public.transactions for delete using(public.is_household_member(household_id));
drop policy if exists "credits read" on public.credits;
create policy "credits read" on public.credits for select using(public.is_household_member(household_id));
drop policy if exists "credits insert" on public.credits;
create policy "credits insert" on public.credits for insert with check(public.is_household_member(household_id) and created_by=auth.uid());
drop policy if exists "credits update" on public.credits;
create policy "credits update" on public.credits for update using(public.is_household_member(household_id)) with check(public.is_household_member(household_id));
drop policy if exists "credits delete" on public.credits;
create policy "credits delete" on public.credits for delete using(public.is_household_member(household_id));
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text) to authenticated;
