CREATE TABLE IF NOT EXISTS audience_daily (
    day TEXT NOT NULL,
    exhibit_id TEXT NOT NULL,
    views INTEGER NOT NULL CHECK (views > 0),
    PRIMARY KEY (day, exhibit_id)
) WITHOUT ROWID;
