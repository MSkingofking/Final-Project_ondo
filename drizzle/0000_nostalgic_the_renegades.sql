CREATE TABLE `favorites` (
	`owner` text NOT NULL,
	`product_id` text NOT NULL,
	PRIMARY KEY(`owner`, `product_id`)
);
--> statement-breakpoint
CREATE TABLE `outfits` (
	`owner` text NOT NULL,
	`outfit_key` text NOT NULL,
	`name` text NOT NULL,
	`model_id` text NOT NULL,
	`product_ids` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`owner`, `outfit_key`)
);
--> statement-breakpoint
CREATE TABLE `rankings` (
	`day` text PRIMARY KEY NOT NULL,
	`votes` text NOT NULL
);
