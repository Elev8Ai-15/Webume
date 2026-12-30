ALTER TABLE `invites` ADD `profile_path` text;--> statement-breakpoint
CREATE UNIQUE INDEX `by_profile_path` ON `invites` (`profile_path`);