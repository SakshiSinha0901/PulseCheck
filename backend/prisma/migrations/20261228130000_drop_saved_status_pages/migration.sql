-- The "save by link" feature was removed. This drops its table (its foreign keys go with it).
-- IF EXISTS makes it safe whether or not the earlier create migration was ever applied.
DROP TABLE IF EXISTS "SavedStatusPage";
