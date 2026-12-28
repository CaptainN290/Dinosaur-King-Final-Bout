create table saves (
  id bigint generated always as identity primary key,
  code_hash text unique not null,
  dino text not null default 'chomp',
  points jsonb not null default '{"rock":0,"paper":0,"scissors":0,"hp":0}',
  wins int not null default 0,
  losses int not null default 0,
  created_at timestamptz not null default now()
);
create table save_cards (
  save_id bigint references saves on delete cascade,
  card_id text not null,
  primary key (save_id, card_id)
);
