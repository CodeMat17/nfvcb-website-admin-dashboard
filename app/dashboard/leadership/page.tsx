"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { PeopleManager, type PersonRow } from "@/components/admin/people-manager";

export default function LeadershipPage() {
  const rows = useQuery(api.leadership.listAll);
  const create = useMutation(api.leadership.create);
  const update = useMutation(api.leadership.update);
  const setPublished = useMutation(api.leadership.setPublished);
  const remove = useMutation(api.leadership.remove);
  const signUpload = useAction(api.cloudinary.signUpload);
  const id = (s: string) => s as Id<"leadership">;

  return (
    <PeopleManager
      label="People"
      title="Supervisory leadership"
      lead="Federal Government leaders shown above management on the Management page."
      noun="leader"
      rows={rows as PersonRow[] | undefined}
      fields={[
        { key: "role", label: "Role", placeholder: "e.g. Honourable Minister", max: 200 },
        { key: "office", label: "Office", placeholder: "e.g. Federal Ministry of Information", max: 200 },
      ]}
      subtitle={(r) => `${r.role ?? ""} · ${r.office ?? ""}`}
      upload={async (file) => (await uploadToCloudinary(file, await signUpload({ folder: "leadership" }))).publicId}
      save={({ id: existing, values, seniority, published, imagePublicId }) =>
        existing
          ? update({ id: id(existing), name: values.name, role: values.role, office: values.office, seniority, published, imagePublicId })
          : create({ name: values.name, role: values.role, office: values.office, seniority, published, imagePublicId, order: Date.now() })
      }
      setPublished={(s, published) => setPublished({ id: id(s), published })}
      remove={(s) => remove({ id: id(s) })}
    />
  );
}
