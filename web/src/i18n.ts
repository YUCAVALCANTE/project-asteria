// Each page is served in Portuguese (index.html) and English (en.html).
export const en =
  typeof document !== "undefined" && document.documentElement.lang === "en";
export const locale = en ? "en-US" : "pt-BR";
export const t = <T>(pt: T, english: T): T => (en ? english : pt);
