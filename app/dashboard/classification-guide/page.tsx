"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { RATINGS } from "@/convex/lib/ratings";
import { Field, Loading, PageHeader, Section } from "@/components/admin/kit";
import { textareaClass } from "@/components/admin/rows";
import { ContentForm, TextList } from "@/components/admin/content-form";

function GuideForm({ ratings: initialRatings, onlineLetter: initialLetter }: { ratings: { code: string; desc: string }[]; onlineLetter: string[] }) {
  const save = useMutation(api.classificationGuide.save);
  const [descs, setDescs] = useState<Record<string, string>>(
    Object.fromEntries(RATINGS.map((r) => [r.code, initialRatings.find((x) => x.code === r.code)?.desc ?? ""])),
  );
  const [letter, setLetter] = useState(initialLetter);

  return (
    <ContentForm
      onSave={() => save({ ratings: RATINGS.map((r) => ({ code: r.code, desc: descs[r.code] ?? "" })), onlineLetter: letter })}
    >
      <Section
        title="Classification symbols"
        description="What each symbol means, shown on the Classification page and the homepage. The symbols and their names are set in law and stay fixed."
      >
        <div className="grid gap-5">
          {RATINGS.map((r) => (
            <Field key={r.code} label={`${r.code} · ${r.label}`} htmlFor={`r-${r.code}`}>
              <textarea
                id={`r-${r.code}`}
                rows={2}
                value={descs[r.code] ?? ""}
                onChange={(e) => setDescs((prev) => ({ ...prev, [r.code]: e.target.value }))}
                className={textareaClass}
              />
            </Field>
          ))}
        </div>
      </Section>
      <Section title="Online classification letter" description="What an application cover letter must contain, listed on the Classification page.">
        <TextList items={letter} onChange={setLetter} addLabel="Add item" label="Letter item" rows={1} />
      </Section>
    </ContentForm>
  );
}

export default function ClassificationGuidePage() {
  const doc = useQuery(api.classificationGuide.getForEditor);
  if (doc === undefined) return <Loading />;
  return (
    <div className="space-y-2">
      <PageHeader label="Services" title="Classification guidance" lead="The meaning of each symbol, and what to send with an online application." />
      <GuideForm ratings={doc?.ratings ?? []} onlineLetter={doc?.onlineLetter ?? []} />
    </div>
  );
}
