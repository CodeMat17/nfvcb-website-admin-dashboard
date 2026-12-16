"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { PeopleManager, type PersonRow } from "@/components/admin/people-manager";

export default function ManagementStaffPage() {
  const rows = useQuery(api.managementStaff.listAll);
  const create = useMutation(api.managementStaff.create);
  const update = useMutation(api.managementStaff.update);
  const setPublished = useMutation(api.managementStaff.setPublished);
  const remove = useMutation(api.managementStaff.remove);
  const signUpload = useAction(api.cloudinary.signUpload);
  const id = (s: string) => s as Id<"managementStaff">;

  return (
    <PeopleManager
      label="People"
      title="Management staff"
      lead="The directors and heads listed on the Management page."
      noun="staff member"
      rows={rows as PersonRow[] | undefined}
      fields={[{ key: "designation", label: "Designation", placeholder: "e.g. Director, Licensing", max: 200 }]}
      subtitle={(r) => String(r.designation ?? "")}
      upload={async (file) => (await uploadToCloudinary(file, await signUpload({ folder: "staff" }))).publicId}
      save={({ id: existing, values, seniority, published, imagePublicId }) =>
        existing
          ? update({ id: id(existing), name: values.name, designation: values.designation, seniority, published, imagePublicId })
          : create({ name: values.name, designation: values.designation, seniority, published, imagePublicId, order: Date.now() })
      }
      setPublished={(s, published) => setPublished({ id: id(s), published })}
      remove={(s) => remove({ id: id(s) })}
    />
  );
}
