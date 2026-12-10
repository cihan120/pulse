-- Full-text search over post text (SQLite FTS5). A regular FTS table that
-- stores the post id next to its text: an external-content table would link
-- rows by posts.rowid, which VACUUM can renumber (posts has a text primary
-- key). unicode61 folds case and, with remove_diacritics 2, accents, so
-- "cafe" finds "Café". Triggers keep it in step with posts; posts are never
-- edited, but the update trigger keeps it right if that changes.
CREATE VIRTUAL TABLE `posts_fts` USING fts5(
	`post_id` UNINDEXED,
	`body`,
	tokenize = 'unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER `posts_fts_after_insert` AFTER INSERT ON `posts` BEGIN
	INSERT INTO `posts_fts` (`post_id`, `body`) VALUES (new.`id`, new.`body`);
END;
--> statement-breakpoint
CREATE TRIGGER `posts_fts_after_delete` AFTER DELETE ON `posts` BEGIN
	DELETE FROM `posts_fts` WHERE `post_id` = old.`id`;
END;
--> statement-breakpoint
CREATE TRIGGER `posts_fts_after_update` AFTER UPDATE OF `id`, `body` ON `posts` BEGIN
	DELETE FROM `posts_fts` WHERE `post_id` = old.`id`;
	INSERT INTO `posts_fts` (`post_id`, `body`) VALUES (new.`id`, new.`body`);
END;
--> statement-breakpoint
-- Index the posts that already exist.
INSERT INTO `posts_fts` (`post_id`, `body`) SELECT `id`, `body` FROM `posts`;
