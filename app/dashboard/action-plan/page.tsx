"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

type Objective = { title: string; objective: string; strategies: string[] };

function PlanForm({ initial }: { initial: Objective[] }) {
  const save = useMutation(api.actionPlan.save);
  const [objectives, setObjectives] = useState<Objective[]>(initial);

  return (
    <ContentForm onSave={() => save({ objectives })}>
      <Section
        title="Action points"
        description="Numbered in the order shown. Each has an objective and the strategies that serve it."
      >
        <Rows
          rows={objectives}
          onChange={setObjectives}
          blank={() => ({ title: "", objective: "", strategies: [""] })}
          addLabel="Add action point"
        >
          {(o, set, i) => (
            <div className="grid gap-4 p-1.5">
              <Field label={`Action point ${i + 1}`} htmlFor={`o-${i}-title`}>
                <input id={`o-${i}-title`} value={o.title} onChange={(e) => set({ title: e.target.value })} className={fieldClass} />
              </Field>
              <Field label="Objective" htmlFor={`o-${i}-objective`}>
                <textarea id={`o-${i}-objective`} rows={3} value={o.objective} onChange={(e) => set({ objective: e.target.value })} className={textareaClass} />
              </Field>
              <div className="grid gap-2">
                <p className="text-sm font-medium">Strategies</p>
                <TextList items={o.strategies} onChange={(strategies) => set({ strategies })} addLabel="Add strategy" label={`Action point ${i + 1} strategy`} />
              </div>
            </div>
          )}
        </Rows>
      </Section>
    </ContentForm>
  );
}

export default function ActionPlanEditorPage() {
  const doc = useQuery(api.actionPlan.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Pages" title="Action plan" lead="The Board's strategic action points, shown on the Action Plan page." />
      <PlanForm initial={doc?.objectives ?? []} />
    </div>
  );
}
