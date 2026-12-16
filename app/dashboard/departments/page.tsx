"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { DEPARTMENT_ICONS, type DepartmentIcon } from "@/convex/lib/departmentIcons";
import { Field, Loading, PageHeader, Section, fieldClass } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { ContentForm } from "@/components/admin/content-form";

type Department = { name: string; icon: string; summary: string; linkLabel?: string; linkHref?: string };

function DepartmentsForm({ initial }: { initial: Department[] }) {
  const save = useMutation(api.departments.save);
  const [items, setItems] = useState<Department[]>(initial);

  return (
    <ContentForm
      onSave={() =>
        save({
          items: items.map((d) => ({ ...d, linkLabel: d.linkLabel || undefined, linkHref: d.linkHref || undefined })),
        })
      }
    >
      <Section
        title="Departments"
        description="Numbered in the order shown. The count on the About and Departments pages follows this list."
      >
        <Rows
          rows={items}
          onChange={setItems}
          blank={() => ({ name: "", icon: "Settings", summary: "", linkLabel: "", linkHref: "" })}
          addLabel="Add department"
        >
          {(d, set, i) => (
            <div className="grid gap-4 p-1.5">
              <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
                <Field label={`Department ${String(i + 1).padStart(2, "0")}`} htmlFor={`d-${i}-name`}>
                  <input id={`d-${i}-name`} value={d.name} onChange={(e) => set({ name: e.target.value })} className={fieldClass} />
                </Field>
                <Field label="Icon" htmlFor={`d-${i}-icon`}>
                  <select id={`d-${i}-icon`} value={d.icon} onChange={(e) => set({ icon: e.target.value })} className={fieldClass}>
                    {(Object.keys(DEPARTMENT_ICONS) as DepartmentIcon[]).map((key) => (
                      <option key={key} value={key}>
                        {DEPARTMENT_ICONS[key]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Summary" htmlFor={`d-${i}-summary`}>
                <textarea id={`d-${i}-summary`} rows={2} value={d.summary} onChange={(e) => set({ summary: e.target.value })} className={textareaClass} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Link text" htmlFor={`d-${i}-ll`} hint="Optional. Points visitors to this department's public work.">
                  <input id={`d-${i}-ll`} value={d.linkLabel ?? ""} onChange={(e) => set({ linkLabel: e.target.value })} placeholder="Ratings & fees" className={fieldClass} />
                </Field>
                <Field label="Link address" htmlFor={`d-${i}-lh`} hint="A site path such as /classification.">
                  <input id={`d-${i}-lh`} value={d.linkHref ?? ""} onChange={(e) => set({ linkHref: e.target.value })} placeholder="/classification" className={fieldClass} />
                </Field>
              </div>
            </div>
          )}
        </Rows>
      </Section>
    </ContentForm>
  );
}

export default function DepartmentsEditorPage() {
  const doc = useQuery(api.departments.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Pages" title="Departments" lead="How the Board is organised, shown on the Departments page." />
      <DepartmentsForm initial={doc?.items ?? []} />
    </div>
  );
}
