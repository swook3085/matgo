CREATE TABLE wallets (
  pid TEXT PRIMARY KEY,
  balance INTEGER NOT NULL,
  last_daily TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pid TEXT NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX ledger_pid_at ON ledger (pid, at DESC);
