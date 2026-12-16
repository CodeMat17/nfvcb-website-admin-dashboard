"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import { Button, Field, Loading, Notice, PageHeader, Section, errorText, fieldClass } from "@/components/admin/kit";
import { MoveButtons, Rows } from "@/components/admin/rows";

type Office = { name: string; officer?: string; phone?: string; address: string };
type Zone = Doc<"zones">;

const blankOffice = (): Office => ({ name: "", officer: "", phone: "", address: "" });

function ZoneForm({ zone, onDone }: { zone?: Zone; onDone: (message: string) => void }) {
  const save = useMutation(api.zones.saveZone);
  const [name, setName] = useState(zone?.zone ?? "");
  const [location, setLocation] = useState(zone?.location ?? "");
  const [offices, setOffices] = useState<Office[]>(zone?.offices ?? [blankOffice()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await save({ id: zone?._id, zone: name, location, offices });
      onDone(`Saved ${name}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-border p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">{zone ? `Edit ${zone.zone}` : "Add a zone"}</h2>
        <button type="button" onClick={() => onDone("")} aria-label="Close" className="text-muted-foreground hover:text-foreground">
          <X className="size-5" />
        </button>
      </div>
      <div className="mt-6 grid gap-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Zone name" htmlFor="z-name">
            <input id="z-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="North Central Zonal Office" className={fieldClass} />
          </Field>
          <Field label="Location" htmlFor="z-loc">
            <input id="z-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Jos, Plateau State" className={fieldClass} />
          </Field>
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">Offices and state centres</p>
          <Rows rows={offices} onChange={setOffices} blank={blankOffice} addLabel="Add office">
            {(o, set, i) => (
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_10rem]">
                <input aria-label={`Office ${i + 1} name`} value={o.name} onChange={(e) => set({ name: e.target.value })} placeholder="Office name" className={fieldClass} />
                <input aria-label={`Office ${i + 1} officer`} value={o.officer ?? ""} onChange={(e) => set({ officer: e.target.value })} placeholder="Officer (optional)" className={fieldClass} />
                <input aria-label={`Office ${i + 1} phone`} value={o.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} placeholder="Phone (optional)" inputMode="tel" className={fieldClass} />
                <input aria-label={`Office ${i + 1} address`} value={o.address} onChange={(e) => set({ address: e.target.value })} placeholder="Address" className={`${fieldClass} sm:col-span-3`} />
              </div>
            )}
          </Rows>
        </div>
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy}>
            {zone ? "Save zone" : "Add zone"}
          </Button>
          <Button variant="ghost" onClick={() => onDone("")}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

function VerificationEmails({ rows }: { rows: Doc<"verificationEmails">[] }) {
  const save = useMutation(api.zones.saveVerificationEmails);
  const [list, setList] = useState(rows.map((r) => ({ office: r.office, email: r.email })));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  // Follow live changes until someone starts editing.
  useEffect(() => {
    if (!dirty) setList(rows.map((r) => ({ office: r.office, email: r.email })));
  }, [rows, dirty]);

  return (
    <div className="grid gap-4">
      <Rows
        rows={list}
        onChange={(next) => {
          setList(next);
          setDirty(true);
          setMessage(null);
        }}
        blank={() => ({ office: "", email: "" })}
        addLabel="Add address"
      >
        {(r, set, i) => (
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label={`Row ${i + 1} office`} value={r.office} onChange={(e) => set({ office: e.target.value })} placeholder="Office" className={fieldClass} />
            <input aria-label={`Row ${i + 1} email`} value={r.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@nfvcb.gov.ng" type="email" className={fieldClass} />
          </div>
        )}
      </Rows>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div>
        <Button
          busy={busy}
          disabled={!dirty}
          onClick={async () => {
            setBusy(true);
            try {
              await save({ rows: list });
              setDirty(false);
              setMessage({ tone: "success", text: "Verification emails saved." });
            } catch (err) {
              setMessage({ tone: "danger", text: errorText(err) });
            } finally {
              setBusy(false);
            }
          }}
        >
          Save emails
        </Button>
      </div>
    </div>
  );
}

export default function ZonesPage() {
  const admin = useAdmin();
  const data = useQuery(api.zones.listAll);
  const move = useMutation(api.zones.moveZone);
  const remove = useMutation(api.zones.removeZone);
  const [editing, setEditing] = useState<Id<"zones"> | "new" | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const done = (message: string) => {
    setEditing(null);
    setFlash(message || null);
  };

  if (data === undefined) return <Loading />;
  const current = editing && editing !== "new" ? data.zones.find((z) => z._id === editing) : undefined;

  return (
    <div className="space-y-10">
      <PageHeader
        label="Directory"
        title="Zones & offices"
        lead="Zonal offices and state centres, shown on the Zones page, the Contact page and the homepage."
        actions={
          editing === null && (
            <Button onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Add zone
            </Button>
          )
        }
      />

      {flash && <Notice tone="success">{flash}</Notice>}
      {editing !== null && <ZoneForm key={editing} zone={current} onDone={done} />}

      <ol className="divide-y divide-border border-y border-border">
        {data.zones.map((z, i) => (
          <li key={z._id} className="flex flex-wrap items-start gap-4 py-4 sm:flex-nowrap">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{z.zone}</p>
              <p className="text-sm text-muted-foreground">
                {z.location} · {z.offices.length} {z.offices.length === 1 ? "office" : "offices"}
              </p>
              <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{z.offices.map((o) => o.name).join(" · ")}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <MoveButtons
                label={z.zone}
                first={i === 0}
                last={i === data.zones.length - 1}
                onMove={(direction) => move({ id: z._id, direction }).catch((e) => setFlash(errorText(e)))}
              />
              <Button variant="small" onClick={() => setEditing(z._id)} aria-label={`Edit ${z.zone}`}>
                <Pencil className="size-3.5" /> Edit
              </Button>
              {admin.isSuperAdmin && (
                <Button
                  variant="small"
                  className="text-destructive"
                  aria-label={`Delete ${z.zone}`}
                  onClick={() => {
                    if (!window.confirm(`Delete ${z.zone} and its ${z.offices.length} offices?`)) return;
                    remove({ id: z._id }).then(() => setFlash(`${z.zone} deleted.`), (e) => setFlash(errorText(e)));
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="border-t border-border">
        <Section
          title="Verification emails"
          description="Where the public sends classification-verification requests. Shown on the Zones and Classification pages."
        >
          <VerificationEmails rows={data.emails} />
        </Section>
      </div>
    </div>
  );
}
