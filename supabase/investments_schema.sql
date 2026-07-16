-- ============================================================
-- Matrices Finance — Investments (businesses per investor)
-- Run this in the Supabase SQL editor. Safe to re-run.
-- ============================================================

create extension if not exists "uuid-ossp";

-- One row per business/investment an investor puts capital into.
create table if not exists investments (
  id          uuid primary key default uuid_generate_v4(),
  investor_id uuid not null references investors(id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index if not exists investments_investor_id_idx on investments(investor_id);

-- Tie each transaction to a business. Null = legacy "General" bucket.
alter table transactions
  add column if not exists investment_id uuid references investments(id) on delete set null;
create index if not exists transactions_investment_id_idx on transactions(investment_id);
