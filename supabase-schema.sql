-- HDO PRO SERVICES — Supabase Schema
-- Run this entire file in: Supabase Dashboard → SQL Editor → New query

-- ─── Tables ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS companies (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  description     TEXT,
  logo_url        TEXT,
  wallet_balance  NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employees (
  id              SERIAL PRIMARY KEY,
  company_id      INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  first_name      TEXT NOT NULL,
  last_name       TEXT NOT NULL,
  position        TEXT,
  nationality     TEXT,
  passport_number TEXT,
  email           TEXT,
  phone           TEXT,
  photo_url       TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS documents (
  id              SERIAL PRIMARY KEY,
  employee_id     INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  company_id      INTEGER REFERENCES companies(id) ON DELETE CASCADE,
  document_name   TEXT NOT NULL,
  document_type   TEXT NOT NULL,
  expiry_date     DATE NOT NULL,
  file_url        TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  price       NUMERIC(10,2) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoices (
  id              SERIAL PRIMARY KEY,
  company_id      INTEGER REFERENCES companies(id) ON DELETE CASCADE,
  employee_id     INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  invoice_number  TEXT NOT NULL,
  total_amount    NUMERIC(10,2) NOT NULL,
  paid_amount     NUMERIC(10,2) NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'pending',
  issue_date      DATE NOT NULL,
  due_date        DATE,
  notes           TEXT,
  items           JSONB DEFAULT '[]'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id              SERIAL PRIMARY KEY,
  company_id      INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  type            TEXT NOT NULL,
  amount          NUMERIC(12,2) NOT NULL,
  description     TEXT,
  reference_id    INTEGER,
  reference_type  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Disable Row Level Security (allow service_role + anon full access) ──────

ALTER TABLE companies           DISABLE ROW LEVEL SECURITY;
ALTER TABLE employees           DISABLE ROW LEVEL SECURITY;
ALTER TABLE documents           DISABLE ROW LEVEL SECURITY;
ALTER TABLE services            DISABLE ROW LEVEL SECURITY;
ALTER TABLE invoices            DISABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions DISABLE ROW LEVEL SECURITY;
