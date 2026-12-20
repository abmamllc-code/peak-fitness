-- Progress photos synced from each athlete phone. owner is adnan or ali.
-- adam photo ids are stored with owner ali. JPEG bytes stay under the D1 2 MB row limit.
CREATE TABLE progress_photos (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL CHECK (owner IN ('adnan', 'ali')),
  week TEXT NOT NULL,
  slot TEXT NOT NULL,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX progress_photos_owner ON progress_photos(owner, week);
