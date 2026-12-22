/**
 * Numărul în forma cerută de WhatsApp: doar cifre, cu prefixul țării.
 * „0722 123 456", „+40 722..." și „0040722..." ajung toate „40722...".
 */
export function numarInternational(telefon: string): string {
  return telefon
    .replace(/\D/g, "")
    .replace(/^00/, "")
    .replace(/^0/, "40");
}

/** Același lucru, dar `null` când ce s-a scris nu poate fi un număr întreg. */
export function numarDeWhatsapp(telefon: string | null): string | null {
  const numar = numarInternational(telefon ?? "");
  return numar.length >= 10 && numar.length <= 15 ? numar : null;
}
