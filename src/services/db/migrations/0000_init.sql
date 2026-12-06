CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`category` text DEFAULT 'other' NOT NULL,
	`barcode` text,
	`expires_on` text,
	`expiry_kind` text,
	`quantity` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`source` text,
	`zone` text DEFAULT 'fridge' NOT NULL,
	`shelf` text DEFAULT 'mid' NOT NULL,
	`is_foreign` integer DEFAULT false NOT NULL,
	`owner` integer,
	`added_at` text NOT NULL,
	`closed_at` text,
	CONSTRAINT "products_expiry_required" CHECK("products"."is_foreign" = 1 OR "products"."expires_on" IS NOT NULL),
	CONSTRAINT "products_quantity_range" CHECK("products"."quantity" BETWEEN 1 AND 9)
);
--> statement-breakpoint
CREATE INDEX `products_status_expires_idx` ON `products` (`status`,`expires_on`);--> statement-breakpoint
CREATE INDEX `products_barcode_idx` ON `products` (`barcode`);--> statement-breakpoint
CREATE TABLE `shopping_items` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
