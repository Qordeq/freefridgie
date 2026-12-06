CREATE TABLE `fridge_members` (
	`fridge_id` text NOT NULL,
	`user_id` text NOT NULL,
	`display_name` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	PRIMARY KEY(`fridge_id`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `fridges` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`is_personal` integer DEFAULT false NOT NULL,
	`role` text DEFAULT 'owner' NOT NULL,
	`pending` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `products` ADD `fridge_id` text;--> statement-breakpoint
ALTER TABLE `products` ADD `added_by` text;--> statement-breakpoint
ALTER TABLE `products` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `products` ADD `dirty` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `deleted` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `rev` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `products_fridge_idx` ON `products` (`fridge_id`,`status`);--> statement-breakpoint
CREATE INDEX `products_dirty_idx` ON `products` (`dirty`);--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `fridge_id` text;--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `added_by` text;--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `dirty` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `deleted` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `rev` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `shopping_fridge_idx` ON `shopping_items` (`fridge_id`);--> statement-breakpoint
CREATE INDEX `shopping_dirty_idx` ON `shopping_items` (`dirty`);