CREATE TABLE `analytics_salt` (
	`day` text PRIMARY KEY NOT NULL,
	`salt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `page_view` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`day` text NOT NULL,
	`path` text NOT NULL,
	`spotlight_id` text,
	`visitor_hash` text NOT NULL,
	`session_id` text NOT NULL,
	`entry` integer DEFAULT false NOT NULL,
	`referrer` text,
	`utm_source` text,
	`utm_medium` text,
	`utm_campaign` text,
	`country` text,
	`region` text,
	`city` text,
	`device` text,
	`browser` text,
	`os` text,
	`engaged_ms` integer DEFAULT 0 NOT NULL,
	`scroll_depth` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`spotlight_id`) REFERENCES `spotlight`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `page_view_day_idx` ON `page_view` (`day`);--> statement-breakpoint
CREATE INDEX `page_view_visitor_idx` ON `page_view` (`visitor_hash`,`created_at`);--> statement-breakpoint
CREATE INDEX `page_view_spotlight_idx` ON `page_view` (`spotlight_id`,`day`);--> statement-breakpoint
CREATE TABLE `spotlight_reaction` (
	`spotlight_id` text NOT NULL,
	`voter_key` text NOT NULL,
	`reaction` text NOT NULL,
	`ip_hash` text,
	`country` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`spotlight_id`, `voter_key`),
	FOREIGN KEY (`spotlight_id`) REFERENCES `spotlight`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `spotlight_reaction_ip_idx` ON `spotlight_reaction` (`ip_hash`,`created_at`);