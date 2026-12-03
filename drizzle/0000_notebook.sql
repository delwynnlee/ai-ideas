CREATE TABLE `ideas` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`stage` text NOT NULL,
	`sourceType` text NOT NULL,
	`sourceTitle` text NOT NULL,
	`sourceUrl` text NOT NULL,
	`sourceKey` text,
	`createdAt` text NOT NULL,
	`updatedAt` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `source_per_owner` ON `ideas` (`owner`,`sourceKey`);--> statement-breakpoint
CREATE TABLE `reviews` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`ideaId` text NOT NULL,
	`provider` text NOT NULL,
	`mode` text NOT NULL,
	`focus` text NOT NULL,
	`body` text NOT NULL,
	`createdAt` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
