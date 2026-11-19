create table if not exists njuka_games (
  id serial primary key,
  code text not null unique,
  status text not null default 'waiting',
  turn_seat smallint,
  deck jsonb not null default '[]'::jsonb,
  active_card text,
  discarded_by smallint,
  winner_seat smallint,
  notice text not null default '',
  version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists njuka_seats (
  id serial primary key,
  game_id integer not null references njuka_games(id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  display_name text not null,
  secret text not null unique,
  hand jsonb not null default '[]'::jsonb,
  unique (game_id, seat)
);
