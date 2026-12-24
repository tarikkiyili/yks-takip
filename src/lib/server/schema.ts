/** Yeni sürümün tabloları. Eski sürümün tablolarına dokunmaz. */
export const SCHEMA = [
  // data null: kullanıcı bulut verisini sildi; eski sürümden yeniden aktarılmaz.
  `create table if not exists yks_state (
    user_id text primary key, data jsonb, recent jsonb not null default '[]',
    version int not null default 1, updated_at timestamptz not null default now()
  )`,
  `create table if not exists yks_history (
    user_id text not null, day date not null, data jsonb not null, primary key (user_id, day)
  )`,
  `create table if not exists yks_image (
    user_id text not null, id text not null, type text not null, body bytea not null,
    created_at timestamptz not null default now(), primary key (user_id, id)
  )`,
  `create table if not exists yks_share (
    token text primary key, user_id text not null unique, created_at timestamptz not null default now()
  )`,
  `create table if not exists yks_group (
    id text primary key, name text not null, code text not null unique, owner text not null,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists yks_member (
    group_id text not null references yks_group(id) on delete cascade, user_id text not null,
    name text not null, joined_at timestamptz not null default now(), primary key (group_id, user_id)
  )`,
  `create index if not exists yks_member_user on yks_member (user_id)`,
];
