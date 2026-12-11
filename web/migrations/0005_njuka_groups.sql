alter table njuka_games add column if not exists mode text not null default 'private';
alter table njuka_games add column if not exists max_players smallint not null default 2;

alter table njuka_seats drop constraint if exists njuka_seats_seat_check;
alter table njuka_seats add constraint njuka_seats_seat_check check (seat in (0, 1, 2, 3));
