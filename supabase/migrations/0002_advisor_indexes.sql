-- Phase 7: performance advisor fixes (unindexed foreign keys, table without a primary key). No behaviour change.
create index if not exists pairing_codes_group_idx on public.pairing_codes (group_id);
create index if not exists pairing_codes_created_by_idx on public.pairing_codes (created_by);
alter table public.pairing_attempts add column if not exists id bigint generated always as identity primary key;
