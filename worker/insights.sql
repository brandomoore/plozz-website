CREATE TABLE weekly (
  week INTEGER NOT NULL,
  metric TEXT NOT NULL,
  adoption INTEGER NOT NULL,
  uses INTEGER NOT NULL,
  PRIMARY KEY (week, metric)
) WITHOUT ROWID;

CREATE TABLE monthly (
  month INTEGER NOT NULL,
  platform TEXT NOT NULL,
  devices INTEGER NOT NULL,
  PRIMARY KEY (month, platform)
) WITHOUT ROWID;
