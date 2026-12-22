CREATE TABLE `setari_aplicatie` (
	`cheie` text PRIMARY KEY NOT NULL,
	`valoare` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `prezente` ADD `parinte_anuntat_la` integer;--> statement-breakpoint
ALTER TABLE `prezente` ADD `parinte_anuntat_de_id` integer REFERENCES lideri(id);