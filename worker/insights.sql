CREATE TABLE active_devices (
  period TEXT NOT NULL CHECK (period IN ('week', 'month')),
  start INTEGER NOT NULL,
  platform TEXT NOT NULL,
  metric TEXT NOT NULL,
  devices INTEGER NOT NULL,
  PRIMARY KEY (period, start, platform, metric)
) WITHOUT ROWID;
