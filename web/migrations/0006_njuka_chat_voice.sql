alter table njuka_messages
  add column if not exists kind text not null default 'text',
  add column if not exists audio_data text,
  add column if not exists duration_seconds smallint;

alter table njuka_messages
  drop constraint if exists njuka_messages_kind_check;

alter table njuka_messages
  add constraint njuka_messages_kind_check check (kind in ('text', 'voice'));
