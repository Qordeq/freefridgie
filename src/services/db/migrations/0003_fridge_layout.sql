ALTER TABLE `fridges` ADD `layout` text;--> statement-breakpoint
ALTER TABLE `fridges` ADD `layout_dirty` integer DEFAULT false NOT NULL;