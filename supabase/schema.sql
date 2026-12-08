-- =====================================================================
-- Plataforma multi-atletas: Meninos da Vila Academy
-- Supabase > SQL Editor > New query > cole tudo > Run (pode rodar de novo sem erro)
-- =====================================================================

-- ---------- CATEGORIAS (editáveis no painel admin) ----------
create table if not exists public.categories (
  name text primary key,
  sort int not null default 0
);
insert into public.categories (name, sort)
  select 'Sub-' || g, g from generate_series(7, 20) g
  on conflict do nothing;

-- ---------- PERFIS DE CONTA ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  role text not null default 'responsavel' check (role in ('responsavel','treinador','admin')),
  created_at timestamptz not null default now()
);

-- ---------- ATLETAS (cada atleta tem perfil e acompanhamento próprios) ----------
create table if not exists public.athletes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  birth_date date,
  category text not null references public.categories(name) on update cascade,
  position text,
  bio text,
  photo_url text,
  is_public boolean not null default false,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Quem pode ver/editar cada atleta (responsáveis e treinadores)
create table if not exists public.athlete_members (
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  relation text not null default 'responsavel' check (relation in ('responsavel','treinador')),
  primary key (athlete_id, user_id)
);

-- ---------- FUNÇÕES DE PERMISSÃO ----------
create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
create or replace function public.is_staff() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','treinador'));
$$;
create or replace function public.can_access_athlete(aid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select public.is_admin() or exists (
    select 1 from public.athlete_members m where m.athlete_id = aid and m.user_id = auth.uid());
$$;

-- ---------- POLÍTICAS: categorias, perfis, atletas, vínculos ----------
alter table public.categories enable row level security;
drop policy if exists "cat: leitura pública" on public.categories;
create policy "cat: leitura pública" on public.categories for select using (true);
drop policy if exists "cat: admin escreve" on public.categories;
create policy "cat: admin escreve" on public.categories for all using (public.is_admin()) with check (public.is_admin());

alter table public.profiles enable row level security;
drop policy if exists "perfil: ler" on public.profiles;
create policy "perfil: ler" on public.profiles for select using (auth.uid() = id or public.is_admin());
drop policy if exists "perfil: atualizar o próprio" on public.profiles;
create policy "perfil: atualizar o próprio" on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);
-- Ninguém muda o próprio "role" pelo navegador; só pela função admin_set_role abaixo.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

alter table public.athletes enable row level security;
drop policy if exists "atleta: membros leem" on public.athletes;
create policy "atleta: membros leem" on public.athletes for select to authenticated using (public.can_access_athlete(id));
drop policy if exists "atleta: criar" on public.athletes;
create policy "atleta: criar" on public.athletes for insert to authenticated
  with check (created_by = auth.uid() or public.is_admin());
drop policy if exists "atleta: membros editam" on public.athletes;
create policy "atleta: membros editam" on public.athletes for update to authenticated
  using (public.can_access_athlete(id)) with check (public.can_access_athlete(id));
drop policy if exists "atleta: apagar" on public.athletes;
create policy "atleta: apagar" on public.athletes for delete to authenticated
  using (public.is_admin() or created_by = auth.uid());

alter table public.athlete_members enable row level security;
drop policy if exists "vinculo: ler" on public.athlete_members;
create policy "vinculo: ler" on public.athlete_members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "vinculo: admin escreve" on public.athlete_members;
create policy "vinculo: admin escreve" on public.athlete_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Vitrine pública: só dados seguros (sem data de nascimento completa) e só atletas marcados como públicos
create or replace view public.public_athletes as
  select slug, name, category, position, photo_url, bio, extract(year from birth_date)::int as birth_year
  from public.athletes where is_public;
grant select on public.public_athletes to anon, authenticated;

-- ---------- TRIGGERS ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email)
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.add_creator_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into public.athlete_members (athlete_id, user_id, relation)
    values (new.id, new.created_by, 'responsavel') on conflict do nothing;
  end if;
  return new;
end; $$;
drop trigger if exists on_athlete_created on public.athletes;
create trigger on_athlete_created after insert on public.athletes
  for each row execute function public.add_creator_member();

-- ---------- FUNÇÕES DO PAINEL ADMIN ----------
create or replace function public.admin_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores.'; end if;
  if p_role not in ('responsavel','treinador','admin') then raise exception 'Papel inválido.'; end if;
  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'Você não pode remover o seu próprio acesso de administrador.';
  end if;
  update public.profiles set role = p_role where id = p_user;
end; $$;

create or replace function public.admin_vincular(p_athlete uuid, p_email text, p_relation text default 'responsavel') returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Apenas administradores.'; end if;
  select id into uid from public.profiles where lower(email) = lower(trim(p_email));
  if uid is null then
    raise exception 'Nenhuma conta com este e-mail. A pessoa precisa se cadastrar primeiro.';
  end if;
  insert into public.athlete_members (athlete_id, user_id, relation)
  values (p_athlete, uid, p_relation)
  on conflict (athlete_id, user_id) do update set relation = excluded.relation;
end; $$;

revoke execute on function public.admin_set_role(uuid, text) from public, anon;
revoke execute on function public.admin_vincular(uuid, text, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
grant execute on function public.admin_vincular(uuid, text, text) to authenticated;

-- ---------- REGISTROS POR ATLETA (jogos, treinos, avaliações físicas) ----------
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  date date not null,
  opponent text not null,
  competition text check (competition in ('Campeonato','Amistoso','Copa','Outro')),
  result text check (result in ('Vitória','Empate','Derrota')),
  minutes int check (minutes between 0 and 120),
  goals int not null default 0 check (goals >= 0),
  assists int not null default 0 check (assists >= 0),
  rating numeric(3,1) not null check (rating between 0 and 10),
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.trainings (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  date date not null,
  attendance text not null check (attendance in ('Presente','Falta justificada','Falta')),
  rating numeric(3,1) not null check (rating between 0 and 10),
  focus text not null default 'Geral',
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.physical_assessments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  date date not null,
  speed numeric(3,1) check (speed between 0 and 10),
  endurance numeric(3,1) check (endurance between 0 and 10),
  agility numeric(3,1) check (agility between 0 and 10),
  strength numeric(3,1) check (strength between 0 and 10),
  flexibility numeric(3,1) check (flexibility between 0 and 10),
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['games','trainings','physical_assessments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "membros" on public.%I', t);
    execute format('create policy "membros" on public.%I for all to authenticated using (public.can_access_athlete(athlete_id)) with check (public.can_access_athlete(athlete_id))', t);
    execute format('create index if not exists %I on public.%I (athlete_id, date desc)', t || '_ath_date', t);
  end loop;
end $$;

-- ---------- CONTEÚDO PÚBLICO ----------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('jogo','treino','participacao','evento','acao')),
  title text not null,
  starts_at timestamptz not null,
  location text,
  description text,
  category text references public.categories(name) on update cascade on delete set null, -- vazio = todas
  created_at timestamptz not null default now()
);
alter table public.events enable row level security;
drop policy if exists "eventos: leitura pública" on public.events;
create policy "eventos: leitura pública" on public.events for select using (true);
drop policy if exists "eventos: equipe escreve" on public.events;
create policy "eventos: equipe escreve" on public.events for all using (public.is_staff()) with check (public.is_staff());

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('imprensa','conteudo')),
  title text not null,
  excerpt text,
  url text,
  published_at date not null default current_date,
  published boolean not null default true
);
alter table public.posts enable row level security;
drop policy if exists "posts: leitura pública" on public.posts;
create policy "posts: leitura pública" on public.posts for select using (published or public.is_admin());
drop policy if exists "posts: admin escreve" on public.posts;
create policy "posts: admin escreve" on public.posts for all using (public.is_admin()) with check (public.is_admin());

-- ---------- STORAGE ----------
-- avatars: foto de perfil da conta (pasta = id do usuário)
-- athlete-photos: foto de cada atleta (pasta = id do atleta)
insert into storage.buckets (id, name, public) values ('avatars','avatars',true), ('athlete-photos','athlete-photos',true)
  on conflict (id) do nothing;

drop policy if exists "fotos: leitura pública" on storage.objects;
create policy "fotos: leitura pública" on storage.objects for select
  using (bucket_id in ('avatars','athlete-photos'));

drop policy if exists "avatars: dono escreve" on storage.objects;
create policy "avatars: dono escreve" on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "atleta-fotos: membros escrevem" on storage.objects;
create policy "atleta-fotos: membros escrevem" on storage.objects for all to authenticated
  using (bucket_id = 'athlete-photos' and public.can_access_athlete(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'athlete-photos' and public.can_access_athlete(((storage.foldername(name))[1])::uuid));

-- ---------- PRIMEIRO ADMINISTRADOR ----------
-- 1) Cadastre-se normalmente no site.  2) Rode (com o seu e-mail):
-- update public.profiles set role = 'admin' where email = 'seu-email@exemplo.com';
