create table if not exists njuka_messages (
  id serial primary key,
  game_id integer not null references njuka_games(id) on delete cascade,
  seat_id integer not null references njuka_seats(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists njuka_messages_game_id_id_idx
  on njuka_messages (game_id, id);
