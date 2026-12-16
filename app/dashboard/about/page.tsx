"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

type About = NonNullable<FunctionReturnType<typeof api.about.getForEditor>>;

const blank: About = { mission: "", vision: "", functions: [], philosophy: [], strategicGoals: [], history: [] };

function AboutForm({ initial }: { initial: About }) {
  const save = useMutation(api.about.save);
  const [a, setA] = useState(initial);
  const set = (patch: Partial<About>) => setA((prev) => ({ ...prev, ...patch }));

  return (
    <ContentForm onSave={() => save(a)}>
      <Section title="Vision & mission" description="Shown on the About page and in full on Vision & Goals.">
        <div className="grid gap-5">
          <Field label="Vision" htmlFor="a-vision">
            <textarea id="a-vision" rows={3} value={a.vision} onChange={(e) => set({ vision: e.target.value })} className={textareaClass} />
          </Field>
          <Field label="Mission" htmlFor="a-mission">
            <textarea id="a-mission" rows={4} value={a.mission} onChange={(e) => set({ mission: e.target.value })} className={textareaClass} />
          </Field>
        </div>
      </Section>
      <Section title="Strategic goals" description="Listed on Vision & Goals. The count updates itself wherever the site mentions it.">
        <TextList items={a.strategicGoals} onChange={(strategicGoals) => set({ strategicGoals })} addLabel="Add goal" label="Goal" />
      </Section>
      <Section title="Functions" description="The Board's statutory functions, on the About page.">
        <TextList items={a.functions} onChange={(functions) => set({ functions })} addLabel="Add function" label="Function" />
      </Section>
      <Section title="Philosophy" description="The principles behind classification, on the About page.">
        <TextList items={a.philosophy} onChange={(philosophy) => set({ philosophy })} addLabel="Add principle" label="Principle" rows={3} />
      </Section>
      <Section title="History" description="Milestones on the About page's timeline, oldest first.">
        <Rows rows={a.history} onChange={(history) => set({ history })} blank={() => ({ year: "", title: "", body: "" })} addLabel="Add milestone">
          {(h, setRow, i) => (
            <div className="grid gap-2">
              <div className="grid gap-2 sm:grid-cols-[7rem_1fr]">
                <input aria-label={`Milestone ${i + 1} year`} value={h.year} onChange={(e) => setRow({ year: e.target.value })} placeholder="1993" className={fieldClass} />
                <input aria-label={`Milestone ${i + 1} title`} value={h.title} onChange={(e) => setRow({ title: e.target.value })} placeholder="Title" className={fieldClass} />
              </div>
              <textarea aria-label={`Milestone ${i + 1} description`} rows={2} value={h.body} onChange={(e) => setRow({ body: e.target.value })} placeholder="What happened" className={textareaClass} />
            </div>
          )}
        </Rows>
      </Section>
    </ContentForm>
  );
}

export default function AboutEditorPage() {
  const doc = useQuery(api.about.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Pages" title="About the Board" lead="Vision, mission, goals, functions, philosophy and history." />
      <AboutForm initial={doc ?? blank} />
    </div>
  );
}
