/**
 * The statutory classification symbols. Codes, names and artwork are fixed in
 * the public site (approved films are stored by code); the CMS edits only the
 * guidance text for each.
 */
export const RATINGS = [
  { code: "G", label: "General Exhibition" },
  { code: "PG", label: "Parental Guidance" },
  { code: "12", label: "12 Years and Above" },
  { code: "12A", label: "12 Years and Above (Accompanied)" },
  { code: "15", label: "15 Years and Above" },
  { code: "18", label: "18 Years and Above" },
  { code: "RE", label: "Restricted Exhibition" },
] as const;
