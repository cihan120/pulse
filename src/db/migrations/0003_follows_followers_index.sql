DROP INDEX `follows_following_id_idx`;--> statement-breakpoint
CREATE INDEX `follows_following_id_created_at_idx` ON `follows` (`following_id`,`created_at`);