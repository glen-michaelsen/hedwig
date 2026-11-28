ALTER TABLE `spotlight` ADD `social_post_done_at` integer;--> statement-breakpoint
ALTER TABLE `spotlight` ADD `social_story_done_at` integer;--> statement-breakpoint
-- Articles already live when this shipped were shared by hand before the
-- board tracked it. A fixed date rather than "now", so applying this later
-- doesn't sweep up an article that went live in between.
UPDATE `spotlight`
SET `social_post_done_at` = coalesce(`published_at`, unixepoch()),
    `social_story_done_at` = coalesce(`published_at`, unixepoch())
WHERE `published` = 1
  AND `release_id` IN (
    SELECT `id` FROM `press_release`
    WHERE `release_date` IS NULL OR `release_date` <= '2026-11-28'
  );
