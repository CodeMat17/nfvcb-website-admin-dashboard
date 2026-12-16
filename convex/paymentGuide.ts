import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { longText, optionalText, text, textList, url } from "./lib/fields";
import { PAYMENT_ICONS } from "./lib/paymentIcons";
import { readSingle, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";

/* The RevOP payment guide at /services/payments. */

export const get = query({
  args: {},
  handler: async (ctx) => await readSingle(ctx, "paymentGuide"),
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "paymentGuide");
  },
});

const step = v.object({
  title: v.string(),
  body: v.string(),
  note: v.optional(v.string()),
  warn: v.boolean(),
  list: v.array(v.string()),
});
const card = v.object({ icon: v.string(), title: v.string(), body: v.string() });

type StepIn = { title: string; body: string; note?: string; warn: boolean; list: string[] };
type CardIn = { icon: string; title: string; body: string };

function cleanSteps(steps: StepIn[], part: string) {
  if (steps.length === 0) throw new ConvexError(`${part}: add at least one step.`);
  return steps.slice(0, 15).map((s, i) => {
    const title = text(s.title, 120, `${part}, step ${i + 1} title`);
    const note = optionalText(s.note, 500);
    return {
      title,
      body: longText(s.body, 800, `${title}: description`),
      ...(note ? { note } : {}),
      warn: Boolean(note) && s.warn,
      list: textList(s.list, 160, 12),
    };
  });
}

function cleanCards(cards: CardIn[], part: string) {
  return cards.slice(0, 12).map((c, i) => {
    const title = text(c.title, 80, `${part} ${i + 1} title`);
    return {
      icon: c.icon in PAYMENT_ICONS ? c.icon : "Banknote",
      title,
      body: text(c.body, 400, `${title}: description`),
    };
  });
}

const stepText = (s: { title: string; body: string; note?: string; list: string[] }) =>
  [s.title, s.body, ...s.list, s.note].filter(Boolean).join(" / ");

export const save = mutation({
  args: {
    portalUrl: v.string(),
    generate: v.array(step),
    pay: v.array(step),
    channels: v.array(card),
    reminders: v.array(card),
    officialNote: v.string(),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "paymentGuide");
    const admin = await requireEditor(ctx);
    const portalUrl = url(input.portalUrl);
    if (!portalUrl) throw new ConvexError("Portal address is required.");
    const data = {
      portalUrl,
      generate: cleanSteps(input.generate, "Generate a bill"),
      pay: cleanSteps(input.pay, "Make payment"),
      channels: cleanCards(input.channels, "Payment channel"),
      reminders: cleanCards(input.reminders, "Reminder"),
      officialNote: longText(input.officialNote, 800, "Official portal note"),
    };
    await saveSingle(ctx, admin, "paymentGuide", data, (d) => ({
      "Portal address": d.portalUrl,
      "Generate a bill": d.generate.map(stepText),
      "Make payment": d.pay.map(stepText),
      "Payment channels": d.channels.map((c) => `${c.title}: ${c.body}`),
      Reminders: d.reminders.map((r) => `${r.title}: ${r.body}`),
      "Official portal note": d.officialNote,
    }));
  },
});
