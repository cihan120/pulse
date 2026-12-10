CREATE TABLE `post_tags` (
	`post_id` text NOT NULL,
	`tag` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`post_id`, `tag`),
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `post_tags_tag_created_at_post_id_idx` ON `post_tags` (`tag`,`created_at`,`post_id`);--> statement-breakpoint
DROP INDEX `bookmarks_user_id_created_at_idx`;--> statement-breakpoint
CREATE INDEX `bookmarks_user_id_created_at_post_id_idx` ON `bookmarks` (`user_id`,`created_at`,`post_id`);--> statement-breakpoint
DROP INDEX `posts_author_id_created_at_idx`;--> statement-breakpoint
CREATE INDEX `posts_author_id_created_at_id_idx` ON `posts` (`author_id`,`created_at`,`id`);