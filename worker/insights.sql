CREATE TABLE active (
  period TEXT NOT NULL CHECK (period IN ('week', 'month')),
  start INTEGER NOT NULL,
  metric TEXT NOT NULL,
  devices INTEGER NOT NULL,
  PRIMARY KEY (period, start, metric)
) WITHOUT ROWID;
