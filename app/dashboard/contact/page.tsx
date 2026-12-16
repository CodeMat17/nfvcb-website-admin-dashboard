"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CONTACT_ROLES, type ContactRole } from "@/convex/lib/contactRoles";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { ContentForm } from "@/components/admin/content-form";

type Contact = NonNullable<FunctionReturnType<typeof api.contact.getForEditor>>;
type Desk = Contact["desks"][number];

const blank: Contact = { addressLine: "", city: "", region: "", mapQuery: "", desks: [], standards: [] };

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--primary)]" />
      {children}
    </label>
  );
}

function ContactForm({ initial }: { initial: Contact }) {
  const save = useMutation(api.contact.save);
  const [c, setC] = useState(initial);
  const set = (patch: Partial<Contact>) => setC((prev) => ({ ...prev, ...patch }));

  return (
    <ContentForm
      onSave={() =>
        save({
          ...c,
          desks: c.desks.map((d) => ({ ...d, moreLabel: d.moreLabel || undefined, moreHref: d.moreHref || undefined })),
        })
      }
    >
      <Section
        title="Head office"
        description="Shown on the Contact, About and Service Charter pages, in the footer, and in the data search engines read."
      >
        <div className="grid gap-5">
          <Field label="Address" htmlFor="c-addr">
            <input id="c-addr" value={c.addressLine} onChange={(e) => set({ addressLine: e.target.value })} placeholder="Room B913, Federal Secretariat Complex Phase II" className={fieldClass} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="City" htmlFor="c-city">
              <input id="c-city" value={c.city} onChange={(e) => set({ city: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="State" htmlFor="c-region">
              <input id="c-region" value={c.region} onChange={(e) => set({ region: e.target.value })} placeholder="FCT" className={fieldClass} />
            </Field>
          </div>
          <Field label="Map search" htmlFor="c-map" hint="What “Open in Google Maps” on the Contact page searches for.">
            <input id="c-map" value={c.mapQuery} onChange={(e) => set({ mapQuery: e.target.value })} className={fieldClass} />
          </Field>
        </div>
      </Section>

      <Section
        title="Email desks"
        description="Listed on the Contact page in this order. Mark which desk is the general and complaints address (both required), and which appear in the footer."
      >
        <Rows
          rows={c.desks}
          onChange={(desks) => set({ desks })}
          blank={(): Desk => ({ task: "", desk: "", email: "", body: "", moreLabel: "", moreHref: "", inFooter: false })}
          addLabel="Add desk"
        >
          {(d, setRow, i) => (
            <div className="grid gap-4 p-1.5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="What the visitor wants to do" htmlFor={`d-${i}-task`}>
                  <input id={`d-${i}-task`} value={d.task} onChange={(e) => setRow({ task: e.target.value })} placeholder="Apply for or renew a licence" className={fieldClass} />
                </Field>
                <Field label="Desk name" htmlFor={`d-${i}-desk`}>
                  <input id={`d-${i}-desk`} value={d.desk} onChange={(e) => setRow({ desk: e.target.value })} placeholder="Licensing & documentation" className={fieldClass} />
                </Field>
              </div>
              <Field label="Email" htmlFor={`d-${i}-email`}>
                <input id={`d-${i}-email`} type="email" value={d.email} onChange={(e) => setRow({ email: e.target.value })} className={`${fieldClass} font-mono`} />
              </Field>
              <Field label="Description" htmlFor={`d-${i}-body`}>
                <textarea id={`d-${i}-body`} rows={2} value={d.body} onChange={(e) => setRow({ body: e.target.value })} className={textareaClass} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Link text" htmlFor={`d-${i}-ml`} hint="Optional.">
                  <input id={`d-${i}-ml`} value={d.moreLabel ?? ""} onChange={(e) => setRow({ moreLabel: e.target.value })} className={fieldClass} />
                </Field>
                <Field label="Link address" htmlFor={`d-${i}-mh`} hint="A site path such as /services/licensing.">
                  <input id={`d-${i}-mh`} value={d.moreHref ?? ""} onChange={(e) => setRow({ moreHref: e.target.value })} className={fieldClass} />
                </Field>
              </div>
              <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                <label className="flex items-center gap-2 text-sm">
                  Also used as
                  <select
                    value={d.role ?? ""}
                    onChange={(e) => setRow({ role: (e.target.value || undefined) as ContactRole | undefined })}
                    className={`${fieldClass} h-9 w-auto`}
                  >
                    <option value="">Nothing else</option>
                    {(Object.keys(CONTACT_ROLES) as ContactRole[]).map((r) => (
                      <option key={r} value={r}>
                        {CONTACT_ROLES[r]}
                      </option>
                    ))}
                  </select>
                </label>
                <Check checked={d.inFooter} onChange={(inFooter) => setRow({ inFooter })}>
                  Show in the footer
                </Check>
              </div>
            </div>
          )}
        </Rows>
      </Section>

      <Section
        title="Service standards"
        description="The published timelines, e.g. “20 working days to classify material after a valid application”. Choose where each appears."
      >
        <Rows
          rows={c.standards}
          onChange={(standards) => set({ standards })}
          blank={() => ({ value: "", unit: "working days", label: "", onServices: true, onCharter: true })}
          addLabel="Add standard"
        >
          {(s, setRow, i) => (
            <div className="grid gap-3">
              <div className="grid gap-2 sm:grid-cols-[5rem_9rem_1fr]">
                <input aria-label={`Standard ${i + 1} figure`} value={s.value} onChange={(e) => setRow({ value: e.target.value })} placeholder="20" className={`${fieldClass} font-mono`} />
                <input aria-label={`Standard ${i + 1} unit`} value={s.unit} onChange={(e) => setRow({ unit: e.target.value })} placeholder="working days" className={fieldClass} />
                <input aria-label={`Standard ${i + 1} description`} value={s.label} onChange={(e) => setRow({ label: e.target.value })} placeholder="to classify material after a valid application" className={fieldClass} />
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <Check checked={s.onServices} onChange={(onServices) => setRow({ onServices })}>
                  Services page
                </Check>
                <Check checked={s.onCharter} onChange={(onCharter) => setRow({ onCharter })}>
                  Service Charter
                </Check>
              </div>
            </div>
          )}
        </Rows>
      </Section>
    </ContentForm>
  );
}

export default function ContactEditorPage() {
  const doc = useQuery(api.contact.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader
        label="Directory"
        title="Contact & service standards"
        lead="The head office, the email desks and the published timelines. Every page that shows them reads them from here."
      />
      <ContactForm initial={doc ?? blank} />
    </div>
  );
}
