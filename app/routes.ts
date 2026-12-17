export const routes = [
  "history",
  "pooja",
  "festivals",
  "gallery",
  "contact",
  "donations",
  "deities",
  "announcements",
  "special",
  "guide",
  "login",
] as const;
export type Slug = (typeof routes)[number];
