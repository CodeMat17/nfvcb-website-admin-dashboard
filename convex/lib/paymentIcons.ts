/** Icons the public payment guide can draw, with names for the editor. */
export const PAYMENT_ICONS = {
  Banknote: "Banknote",
  CreditCard: "Card",
  Building: "Bank building",
  BadgeCheck: "Check badge",
  Wallet: "Wallet",
  Clock: "Clock",
  Download: "Download",
  ShieldAlert: "Warning shield",
} as const;

export type PaymentIcon = keyof typeof PAYMENT_ICONS;
