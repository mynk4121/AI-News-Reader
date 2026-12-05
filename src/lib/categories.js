// Must match the keys in netlify/lib/feeds.mjs.
export const CATEGORIES = [
  { id: "top", label: "Top stories" },
  { id: "india", label: "India" },
  { id: "world", label: "World" },
  { id: "business", label: "Business" },
  { id: "technology", label: "Technology" },
  { id: "science", label: "Science" },
  { id: "health", label: "Health" },
  { id: "sport", label: "Sport" },
];

export const labelFor = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? id;
