CREATE TABLE device_totals (
  period TEXT NOT NULL CHECK (period IN ('week', 'month')),
  start INTEGER NOT NULL,
  platform TEXT NOT NULL,
  devices TEXT NOT NULL,
  PRIMARY KEY (period, start, platform)
) WITHOUT ROWID;
