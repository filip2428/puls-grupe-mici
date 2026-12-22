CREATE TABLE `formulare` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cod` text NOT NULL,
	`titlu` text NOT NULL,
	`descriere` text,
	`imagine_id` text,
	`stare` text DEFAULT 'ciorna' NOT NULL,
	`intrebari` text NOT NULL,
	`un_singur_raspuns` integer DEFAULT true NOT NULL,
	`inchide_la` text,
	`locuri` integer,
	`mesaj_final` text,
	`buton_text` text,
	`buton_link` text,
	`eveniment_id` integer,
	`creat_de_id` integer,
	`creat_la` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`eveniment_id`) REFERENCES `evenimente`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`creat_de_id`) REFERENCES `lideri`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `formulare_cod_uq` ON `formulare` (`cod`);--> statement-breakpoint
CREATE INDEX `formulare_eveniment_idx` ON `formulare` (`eveniment_id`);--> statement-breakpoint
CREATE TABLE `imagini_formular` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`creat_la` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `persoane_raspuns` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`raspuns_id` integer NOT NULL,
	`formular_id` integer NOT NULL,
	`fel` text NOT NULL,
	`membru_id` integer,
	`nume` text NOT NULL,
	`clasa` integer,
	`telefon` text,
	`adult` integer DEFAULT false NOT NULL,
	`seamana_cu_id` integer,
	`lamurit` integer DEFAULT false NOT NULL,
	`cheie` text,
	FOREIGN KEY (`raspuns_id`) REFERENCES `raspunsuri`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`formular_id`) REFERENCES `formulare`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`membru_id`) REFERENCES `membri`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`seamana_cu_id`) REFERENCES `membri`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `persoane_raspuns_cheie_uq` ON `persoane_raspuns` (`formular_id`,`cheie`);--> statement-breakpoint
CREATE INDEX `persoane_raspuns_raspuns_idx` ON `persoane_raspuns` (`raspuns_id`);--> statement-breakpoint
CREATE INDEX `persoane_raspuns_membru_idx` ON `persoane_raspuns` (`membru_id`);--> statement-breakpoint
CREATE TABLE `raspunsuri` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`formular_id` integer NOT NULL,
	`valori` text NOT NULL,
	`cheie_hash` text NOT NULL,
	`creat_la` integer DEFAULT (unixepoch()) NOT NULL,
	`modificat_la` integer,
	FOREIGN KEY (`formular_id`) REFERENCES `formulare`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `raspunsuri_formular_idx` ON `raspunsuri` (`formular_id`,`creat_la`);