/**
 * Jobs an email desk can do elsewhere on the site: the general address shows
 * on the About page, the footer and in search data; the complaints address on
 * the Law Enforcement and Service Charter pages; licensing on the Licensing page.
 */
export const CONTACT_ROLES = {
  general: "General enquiries address",
  complaints: "Complaints address",
  licensing: "Licensing address",
} as const;

export type ContactRole = keyof typeof CONTACT_ROLES;
