// Persistent per-device user id (UUID generated once) used by the backend
// for history / de-duplication. No auth required for the MVP.
const KEY = "armour_user_id";

export function getUserId(): string {
  if (typeof window === "undefined") return "guest";
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = (crypto as any)?.randomUUID
      ? crypto.randomUUID()
      : `u_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    localStorage.setItem(KEY, id);
  }
  return id;
}

export function getLanguage(): "en" | "hi" {
  if (typeof window === "undefined") return "en";
  return (localStorage.getItem("armour_lang") as "en" | "hi") || "en";
}

export function setLanguage(lang: "en" | "hi") {
  if (typeof window !== "undefined") localStorage.setItem("armour_lang", lang);
}
