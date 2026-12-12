/** Fixed, format-based notices only: do not project parser diagnostics, file
 * names, source text or paths from untrusted school documents. */
export function materialPreviewNotice(file:Pick<File,"name">):string{
  if(/\.pptx$/i.test(file.name))return "PowerPoint-Grundimport: Inhalte, Schriften und Layout können abweichen. Animationen und bestimmte Medien fehlen. Für eine layouttreue Vorschau bitte als PDF exportieren.";
  if(/\.docx$/i.test(file.name))return "Word-Grundimport: Text, Tabellen und unterstützte Bilder werden neu angeordnet. Für das ursprüngliche Seitenlayout bitte als PDF exportieren.";
  return "";
}
