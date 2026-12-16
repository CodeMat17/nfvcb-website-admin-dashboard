"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

type Enforcement = NonNullable<FunctionReturnType<typeof api.enforcement.getForEditor>>;

function EnforcementForm({ initial }: { initial: Enforcement }) {
  const save = useMutation(api.enforcement.save);
  const [major, setMajor] = useState(initial.major);
  const [groups, setGroups] = useState(initial.groups);

  return (
    <ContentForm onSave={() => save({ major, groups })}>
      <Section title="Major infringements" description="The violations found most often in field operations, set large and numbered.">
        <TextList items={major} onChange={setMajor} addLabel="Add infringement" label="Major infringement" />
      </Section>
      <Section title="Other infringements" description="Grouped by the trade they concern. Groups with no entries are dropped on save.">
        <Rows rows={groups} onChange={setGroups} blank={() => ({ group: "", items: [""] })} addLabel="Add group">
          {(g, set, i) => (
            <div className="grid gap-4 p-1.5">
              <Field label="Group" htmlFor={`e-${i}-group`}>
                <input id={`e-${i}-group`} value={g.group} onChange={(e) => set({ group: e.target.value })} className={fieldClass} />
              </Field>
              <TextList items={g.items} onChange={(items) => set({ items })} addLabel="Add infringement" label={`${g.group || "Group"} infringement`} rows={1} />
            </div>
          )}
        </Rows>
      </Section>
    </ContentForm>
  );
}

export default function LawEnforcementEditorPage() {
  const doc = useQuery(api.enforcement.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Pages" title="Law enforcement" lead="The infringements listed on the Law Enforcement page." />
      <EnforcementForm initial={doc ?? { major: [], groups: [] }} />
    </div>
  );
}
