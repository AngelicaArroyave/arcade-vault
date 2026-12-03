create table public.games (
  id         text primary key,          -- mismo id que app/_data/games.ts
  title      text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id          uuid primary key default gen_random_uuid(),
  game_id     text not null references public.games (id),
  player_name text not null check (char_length(player_name) between 1 and 20),
  score       integer not null check (score between 0 and 1000000),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

insert into public.games (id, title) values ('asteroides', 'ASTEROIDES');

-- RLS
alter table public.games  enable row level security;
alter table public.scores enable row level security;

-- Grants explícitos (sin update/delete; sin insert en games)
grant select on public.games  to anon, authenticated;
grant select, insert on public.scores to anon, authenticated;

create policy "games_select_all" on public.games
  for select to anon, authenticated using (true);

create policy "scores_select_all" on public.scores
  for select to anon, authenticated using (true);

create policy "scores_insert_all" on public.scores
  for insert to anon, authenticated with check (true);
