ALTER TABLE `formulare` ADD `grup_harvest` text;--> statement-breakpoint
ALTER TABLE `formulare` ADD `grup_altii` text;--> statement-breakpoint
ALTER TABLE `raspunsuri` ADD `primit_la` integer;--> statement-breakpoint
ALTER TABLE `raspunsuri` ADD `membru_id` integer REFERENCES membri(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `raspunsuri` ADD `invitat_la` integer;