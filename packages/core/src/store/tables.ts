import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const TABLES = `
  create table if not exists plugins (
    id text primary key,
    version text not null,
    folder text not null,
    is_on integer not null,
    problem text
  );

  create table if not exists links (
    source text not null,
    name text not null,
    target text not null,
    made_by text not null,
    at integer not null,
    primary key (source, name, target, made_by)
  );
  create index if not exists links_by_target on links (target, name);

  create table if not exists events (
    id integer primary key autoincrement,
    name text not null,
    address text,
    data text not null,
    made_by text not null,
    at integer not null
  );
  create index if not exists events_by_name on events (name, id);

  create table if not exists event_marks (
    plugin text primary key,
    event_id integer not null
  );

  create table if not exists documents (
    plugin text not null,
    collection text not null,
    key text not null,
    version integer not null,
    value text not null,
    primary key (plugin, collection, key)
  );

  create table if not exists commands (
    id text primary key,
    asked text not null,
    state text not null,
    outcome text,
    at integer not null
  );
`

export const openDatabase = (folder: string): Database => {
  mkdirSync(folder, { recursive: true })
  const path = join(folder, 'core.db')
  const database = new Database(path)

  database.run('pragma busy_timeout = 15000')
  database.run('pragma journal_mode = wal')
  database.run(TABLES)
  return database
}
