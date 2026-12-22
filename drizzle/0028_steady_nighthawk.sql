ALTER TABLE `formulare` ADD `prezenta_dupa_inscrieri` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Formularele de înscriere de până acum: cele puse la o întâlnire, care se închid singure.
UPDATE `formulare` SET `prezenta_dupa_inscrieri` = 1 WHERE `eveniment_id` IS NOT NULL AND `inchide_la` IS NOT NULL;
