-- Crux tables. Run with: npm run db:setup. Safe to run again.
-- Statements are separated by a line holding only: --;;

create table if not exists sandboxes (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,              -- stays the same after "Start over", so limits cannot be reset
  role text not null default 'assistant' check (role in ('assistant', 'underwriter', 'senior', 'cuo', 'compliance')),
  created_at timestamptz not null default now()
)
--;;
create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  sandbox_id uuid not null references sandboxes,
  file_id text not null,                 -- 'kessler'
  version int not null default 1,        -- goes up when the documents change
  received_at timestamptz not null default now(),
  confirmed jsonb,                       -- the value a person confirmed
  confirmed_run uuid,                    -- the agent run they were looking at
  decision jsonb,                        -- the latest human decision
  unique (sandbox_id, file_id)
)
--;;
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions,
  version int not null,
  name text not null,
  bytes bytea not null,
  rows jsonb not null,                   -- the text, row by row, with page or row numbers
  sha256 text not null,
  unique (submission_id, version, name)
)
--;;
alter table submissions add column if not exists cleared jsonb  -- a person decided this broker holds the business, with a reason
--;;
alter table submissions add column if not exists question jsonb -- the question a person sent to the broker
--;;
alter table submissions add column if not exists extra jsonb    -- a reply that was added, or a change made to test the file
--;;
-- The 8 files as the brokers sent them. Kept once, not copied for every visitor. Written by db:setup.
create table if not exists originals (
  file_id text not null,
  name text not null,
  bytes bytea not null,
  rows jsonb not null,
  sha256 text not null,
  primary key (file_id, name)
)
--;;
-- The papers of each submission right now. Version 1 is the original, unless the submission has its own copy.
create or replace view current_documents as
  select s.id as submission_id, s.sandbox_id, s.file_id, d.name, d.bytes, d.rows, d.sha256
    from submissions s join documents d on d.submission_id = s.id and d.version = s.version
  union all
  select s.id, s.sandbox_id, s.file_id, o.name, o.bytes, o.rows, o.sha256
    from submissions s join originals o on o.file_id = s.file_id
    where s.version = 1 and not exists (select 1 from documents d where d.submission_id = s.id and d.version = 1)
--;;
create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions,
  visitor_id uuid not null,
  source text not null check (source in ('laptop', 'public')),
  file_id text not null,
  version int not null,
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  steps jsonb not null default '[]',
  result jsonb,                          -- every figure with its document, place, quote and check
  versions jsonb,                        -- models, prompts and guide used
  tokens int not null default 0,
  model_calls int not null default 0,
  error text,
  is_saved boolean not null default false -- a checked real run, shown when a live run is not possible
)
--;;
alter table runs add column if not exists papers text -- fingerprint of the exact papers read. A saved run is only shown for the same papers
--;;
create index if not exists runs_by_time on runs (source, started_at)
--;;
create table if not exists policy_records (
  id uuid primary key default gen_random_uuid(),
  sandbox_id uuid not null references sandboxes,
  submission_id uuid references submissions, -- empty for records that were there from the start
  name text not null,
  address text not null,
  broker text not null,
  insured_value bigint,
  created_by text not null,
  created_at timestamptz not null default now()
)
--;;
create table if not exists events (
  id bigint generated always as identity primary key,
  sandbox_id uuid not null references sandboxes,
  submission_id uuid not null references submissions,
  run_id uuid references runs,
  at timestamptz not null default clock_timestamp(),
  kind text not null,                    -- 'received', 'step', 'confirmed', 'decision'...
  who text not null,
  by_person boolean not null default false,
  what text not null,
  data jsonb                             -- for a decision: everything known at that moment
)
--;;
create index if not exists events_by_submission on events (submission_id, id)
--;;
create or replace function block_change() returns trigger language plpgsql as $$
begin
  raise exception '% rows can be added, never changed or removed', tg_table_name;
end $$
--;;
create or replace trigger events_no_change before update or delete on events for each row execute function block_change()
--;;
create or replace trigger events_no_truncate before truncate on events for each statement execute function block_change()
--;;
create or replace trigger policy_records_no_change before update or delete on policy_records for each row execute function block_change()
--;;
create or replace trigger policy_records_no_truncate before truncate on policy_records for each statement execute function block_change()
