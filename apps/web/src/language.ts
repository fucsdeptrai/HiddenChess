const key = "maskchess-language";
export type Language = "vi" | "en";

function readLanguage(): Language {
  if (typeof window === "undefined") return "en";
  const override = new URLSearchParams(location.search).get("lang");
  if (override === "vi" || override === "en") return override;
  try {
    return localStorage.getItem(key) === "vi" ? "vi" : "en";
  } catch {
    return "en";
  }
}

export const language = readLanguage();
export function tr(vi: string, en: string) {
  return language === "en" ? en : vi;
}

export function changeLanguage(next: Language) {
  if (next === language) return;
  const url = new URL("/", location.origin);
  try {
    localStorage.setItem(key, next);
  } catch {
    url.searchParams.set("lang", next);
  }
  location.replace(url);
}
