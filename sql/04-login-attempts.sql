-- 04-login-attempts.sql
-- Optional but recommended: keeps the count of wrong staff logins in the database, so the
-- limit (5 wrong tries, then a 15 minute wait) holds across every copy of the server and
-- survives restarts. Without this table the count lives in the server's memory only.
-- The site uses the table as soon as it exists; no code change is needed.
-- Safe to run more than once. Undo: DROP TABLE public.login_attempts;

CREATE TABLE IF NOT EXISTS public.login_attempts (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_address text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_ip_idx ON public.login_attempts (ip_address, created_at);

-- Only the server (service key) reads/writes this table.
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
