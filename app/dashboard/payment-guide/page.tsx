"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { PAYMENT_ICONS, type PaymentIcon } from "@/convex/lib/paymentIcons";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

type Guide = NonNullable<FunctionReturnType<typeof api.paymentGuide.getForEditor>>;
type Step = Guide["generate"][number];
type Card = Guide["channels"][number];

const blank: Guide = { portalUrl: "https://revop.gov.ng", generate: [], pay: [], channels: [], reminders: [], officialNote: "" };

function StepRows({ steps, onChange, part, offset = 0 }: { steps: Step[]; onChange: (s: Step[]) => void; part: string; offset?: number }) {
  return (
    <Rows rows={steps} onChange={onChange} blank={(): Step => ({ title: "", body: "", note: "", warn: false, list: [] })} addLabel="Add step">
      {(s, set, i) => (
        <div className="grid gap-4 p-1.5">
          <Field label={`Step ${String(i + 1 + offset).padStart(2, "0")}`} htmlFor={`${part}-${i}-title`}>
            <input id={`${part}-${i}-title`} value={s.title} onChange={(e) => set({ title: e.target.value })} className={fieldClass} />
          </Field>
          <Field label="What to do" htmlFor={`${part}-${i}-body`}>
            <textarea id={`${part}-${i}-body`} rows={3} value={s.body} onChange={(e) => set({ body: e.target.value })} className={textareaClass} />
          </Field>
          <div className="grid gap-2">
            <p className="text-sm font-medium">Checklist</p>
            <p className="text-xs text-muted-foreground">Optional bullet points, such as the fields to fill in.</p>
            <TextList items={s.list} onChange={(list) => set({ list })} addLabel="Add bullet" label={`Step ${i + 1 + offset} bullet`} rows={1} />
          </div>
          <Field label="Note" htmlFor={`${part}-${i}-note`} hint="Optional. Set off below the step.">
            <textarea id={`${part}-${i}-note`} rows={2} value={s.note ?? ""} onChange={(e) => set({ note: e.target.value })} className={textareaClass} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={s.warn} onChange={(e) => set({ warn: e.target.checked })} className="size-4 accent-[var(--primary)]" />
            Show the note as a warning (something irreversible or easily missed)
          </label>
        </div>
      )}
    </Rows>
  );
}

function CardRows({ cards, onChange, part }: { cards: Card[]; onChange: (c: Card[]) => void; part: string }) {
  return (
    <Rows rows={cards} onChange={onChange} blank={(): Card => ({ icon: "Banknote", title: "", body: "" })} addLabel={`Add ${part.toLowerCase()}`}>
      {(c, set, i) => (
        <div className="grid gap-2">
          <div className="grid gap-2 sm:grid-cols-[1fr_11rem]">
            <input aria-label={`${part} ${i + 1} title`} value={c.title} onChange={(e) => set({ title: e.target.value })} placeholder="Title" className={fieldClass} />
            <select aria-label={`${part} ${i + 1} icon`} value={c.icon} onChange={(e) => set({ icon: e.target.value })} className={fieldClass}>
              {(Object.keys(PAYMENT_ICONS) as PaymentIcon[]).map((key) => (
                <option key={key} value={key}>
                  {PAYMENT_ICONS[key]}
                </option>
              ))}
            </select>
          </div>
          <textarea aria-label={`${part} ${i + 1} description`} rows={2} value={c.body} onChange={(e) => set({ body: e.target.value })} className={textareaClass} />
        </div>
      )}
    </Rows>
  );
}

function GuideForm({ initial }: { initial: Guide }) {
  const save = useMutation(api.paymentGuide.save);
  const [g, setG] = useState(initial);
  const set = (patch: Partial<Guide>) => setG((prev) => ({ ...prev, ...patch }));

  return (
    <ContentForm onSave={() => save({ ...g, generate: g.generate.map(clean), pay: g.pay.map(clean) })}>
      <Section title="Portal" description="The buttons on the page link here, and its name appears in the text.">
        <Field label="Portal address" htmlFor="g-url">
          <input id="g-url" value={g.portalUrl} onChange={(e) => set({ portalUrl: e.target.value })} className={`${fieldClass} font-mono`} />
        </Field>
      </Section>
      <Section title="Part 1: generate a bill" description="Numbered in order.">
        <StepRows steps={g.generate} onChange={(generate) => set({ generate })} part="gen" />
      </Section>
      <Section title="Part 2: make payment" description="Numbering continues from part 1.">
        <StepRows steps={g.pay} onChange={(pay) => set({ pay })} part="pay" offset={g.generate.length} />
      </Section>
      <Section title="Payment channels" description="Shown side by side under part 2.">
        <CardRows cards={g.channels} onChange={(channels) => set({ channels })} part="Channel" />
      </Section>
      <Section title="Key reminders" description="The “Before you pay” list.">
        <CardRows cards={g.reminders} onChange={(reminders) => set({ reminders })} part="Reminder" />
      </Section>
      <Section title="Official portal note" description="The closing note under the reminders.">
        <textarea aria-label="Official portal note" rows={3} value={g.officialNote} onChange={(e) => set({ officialNote: e.target.value })} className={textareaClass} />
      </Section>
    </ContentForm>
  );
}

/** Blank notes are dropped rather than saved as empty text. */
const clean = (s: Step): Step => ({ ...s, note: s.note?.trim() ? s.note : undefined });

export default function PaymentGuideEditorPage() {
  const doc = useQuery(api.paymentGuide.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Services" title="Payment guide" lead="The step-by-step RevOP guide on the Payments page." />
      <GuideForm initial={doc ?? blank} />
    </div>
  );
}
