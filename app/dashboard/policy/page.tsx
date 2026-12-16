"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { textareaClass } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

type Policy = NonNullable<FunctionReturnType<typeof api.policy.getForEditor>>;

const blank: Policy = { considerations: [], criteria: [], regulationsLabel: "", regulationsIntro: "", regulations: [] };

function PolicyForm({ initial }: { initial: Policy }) {
  const save = useMutation(api.policy.save);
  const [p, setP] = useState(initial);
  const set = (patch: Partial<Policy>) => setP((prev) => ({ ...prev, ...patch }));

  return (
    <ContentForm onSave={() => save(p)}>
      <Section title="Main considerations" description="The questions the Board asks of every film.">
        <TextList items={p.considerations} onChange={(considerations) => set({ considerations })} addLabel="Add consideration" label="Consideration" />
      </Section>
      <Section title="Censorship criteria" description="What a film must satisfy to be approved.">
        <TextList items={p.criteria} onChange={(criteria) => set({ criteria })} addLabel="Add criterion" label="Criterion" />
      </Section>
      <Section title="Regulations" description="The current regulations and scale of charges. Update the label and introduction when new regulations are issued.">
        <div className="grid gap-5">
          <Field label="Label" htmlFor="p-label" hint="Shown above the heading, e.g. “2025 regulations”.">
            <input id="p-label" value={p.regulationsLabel} onChange={(e) => set({ regulationsLabel: e.target.value })} className={fieldClass} />
          </Field>
          <Field label="Introduction" htmlFor="p-intro">
            <textarea id="p-intro" rows={3} value={p.regulationsIntro} onChange={(e) => set({ regulationsIntro: e.target.value })} className={textareaClass} />
          </Field>
          <div className="grid gap-2">
            <p className="text-sm font-medium">Regulations</p>
            <TextList items={p.regulations} onChange={(regulations) => set({ regulations })} addLabel="Add regulation" label="Regulation" rows={1} />
          </div>
        </div>
      </Section>
    </ContentForm>
  );
}

export default function PolicyEditorPage() {
  const doc = useQuery(api.policy.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Pages" title="Policy" lead="The lists on the Censorship & Classification Policy page." />
      <PolicyForm initial={doc ?? blank} />
    </div>
  );
}
