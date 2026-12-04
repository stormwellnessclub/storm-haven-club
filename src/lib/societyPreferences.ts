export const SOCIETY_THEMES = [
  "Philosophy & meaning",
  "Personal growth",
  "Women's stories",
  "Wellness & the body",
  "Spirituality",
  "Memoir",
  "Leadership & purpose",
  "Other",
];

export function selectableSocietyThemes(themes: string[]) {
  return themes.filter((theme) => SOCIETY_THEMES.includes(theme));
}