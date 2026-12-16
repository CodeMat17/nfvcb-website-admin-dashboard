"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { CHARTER_ICONS } from "@/convex/lib/charterIcons";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

type Group = { key?: string; title: string; icon: string; intro: string; items: string[] };

const ICON_NAMES: Record<(typeof CHARTER_ICONS)[number], string> = {
  Users: "People",
  Clapperboard: "Clapperboard",
  Landmark: "Government building",
  Heart: "Heart",
};

function CharterForm({ initial }: { initial: Group[] }) {
  const save = useMutation(api.serviceCharter.save);
  const [groups, setGroups] = useState<Group[]>(initial);

  return (
    <ContentForm onSave={() => save({ sections: groups })}>
      <Section
        title="Client groups"
        description="Each group is a section of the Service Charter page, with its own list of commitments. The order here is the order on the page."
      >
        <Rows
          rows={groups}
          onChange={setGroups}
          blank={() => ({ title: "", icon: "Users", intro: "", items: [""] })}
          addLabel="Add client group"
        >
          {(g, set, i) => (
            <div className="grid gap-4 p-1.5">
              <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
                <Field label="Title" htmlFor={`g-${i}-title`}>
                  <input id={`g-${i}-title`} value={g.title} onChange={(e) => set({ title: e.target.value })} placeholder="For All Clients" className={fieldClass} />
                </Field>
                <Field label="Icon" htmlFor={`g-${i}-icon`}>
                  <select id={`g-${i}-icon`} value={g.icon} onChange={(e) => set({ icon: e.target.value })} className={fieldClass}>
                    {CHARTER_ICONS.map((name) => (
                      <option key={name} value={name}>
                        {ICON_NAMES[name]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Introduction" htmlFor={`g-${i}-intro`}>
                <textarea id={`g-${i}-intro`} rows={2} value={g.intro} onChange={(e) => set({ intro: e.target.value })} className={textareaClass} />
              </Field>
              <div className="grid gap-2">
                <p className="text-sm font-medium">Commitments</p>
                <TextList items={g.items} onChange={(items) => set({ items })} addLabel="Add commitment" label={`${g.title || "Group"} commitment`} />
              </div>
            </div>
          )}
        </Rows>
      </Section>
    </ContentForm>
  );
}

export default function ServiceCharterPage() {
  const doc = useQuery(api.serviceCharter.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader
        label="Pages"
        title="Service charter"
        lead="The Board's commitments to each group of clients. Saved as a whole, and every change is logged."
      />
      <CharterForm initial={doc?.sections ?? []} />
    </div>
  );
}
