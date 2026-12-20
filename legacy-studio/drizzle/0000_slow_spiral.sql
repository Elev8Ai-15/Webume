CREATE TABLE `invites` (
	`token` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`target` text NOT NULL,
	`recipient` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `by_owner` ON `invites` (`space`,`target`);--> statement-breakpoint
CREATE TABLE `records` (
	`space` text NOT NULL,
	`kind` text NOT NULL,
	`id` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`space`, `kind`, `id`)
);
--> statement-breakpoint
CREATE TABLE `revisions` (
	`space` text NOT NULL,
	`version` integer NOT NULL,
	`action` text NOT NULL,
	`recorded` integer NOT NULL,
	PRIMARY KEY(`space`, `version`)
);
--> statement-breakpoint
CREATE TABLE `usage` (
	`space` text NOT NULL,
	`day` text NOT NULL,
	`calls` integer NOT NULL,
	PRIMARY KEY(`space`, `day`)
);
