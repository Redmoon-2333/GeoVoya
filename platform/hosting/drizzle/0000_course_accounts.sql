CREATE TABLE IF NOT EXISTS course_accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS course_logins (
  digest TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES course_accounts(id),
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS course_logins_expiry ON course_logins(expires);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS course_auth_limits (
  bucket TEXT PRIMARY KEY,
  until INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS course_limits_expiry ON course_auth_limits(until);
