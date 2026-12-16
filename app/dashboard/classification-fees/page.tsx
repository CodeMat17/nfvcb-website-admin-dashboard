"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Button, Field, Loading, Notice, PageHeader, Section, errorText, fieldClass } from "@/components/admin/kit";
import { Rows } from "@/components/admin/rows";
import { cn } from "@/lib/utils";

/* Numbers are edited as text (commas allowed) and checked on save. */
type FilmRow = { item: string; runtime: string; local: string; english: string; foreign: string };
type TrailerRow = { label: string; amount: string };
type OtherRow = { label: string; value: string };

const show = (n: number) => n.toLocaleString("en-NG");
const money = cn(fieldClass, "font-mono");

function parse(value: string, label: string): number {
  const n = Number(value.replace(/[₦,\s]/g, ""));
  if (!value.trim() || !Number.isFinite(n)) throw new Error(`${label}: enter a number of naira.`);
  return n;
}

function FeeForm({ fees }: { fees: Doc<"classificationFees"> | null }) {
  const save = useMutation(api.classificationFees.save);
  const [film, setFilm] = useState<FilmRow[]>(
    fees?.filmFees.map((r) => ({ item: r.item, runtime: r.runtime, local: show(r.local), english: show(r.english), foreign: show(r.foreign) })) ?? [],
  );
  const [surcharge, setSurcharge] = useState(fees ? String(Math.round(fees.publicExhibitionSurcharge * 1000) / 10) : "");
  const [fastTrack, setFastTrack] = useState(fees ? show(fees.fastTrackFee) : "");
  const [online, setOnline] = useState(fees ? show(fees.onlineClassificationFee) : "");
  const [trailers, setTrailers] = useState<TrailerRow[]>(fees?.trailerFees.map((t) => ({ label: t.label, amount: show(t.amount) })) ?? []);
  const [other, setOther] = useState<OtherRow[]>(fees?.otherFees ?? []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    let input;
    try {
      const pct = Number(surcharge);
      if (!surcharge.trim() || !Number.isFinite(pct)) throw new Error("Public exhibition surcharge: enter a percentage.");
      input = {
        filmFees: film.map((r, i) => ({
          item: r.item || `Item ${i + 1}`,
          runtime: r.runtime,
          local: parse(r.local, `Film row ${i + 1}, local language`),
          english: parse(r.english, `Film row ${i + 1}, English`),
          foreign: parse(r.foreign, `Film row ${i + 1}, foreign`),
        })),
        publicExhibitionSurcharge: pct / 100,
        fastTrackFee: parse(fastTrack, "Fast-track fee"),
        onlineClassificationFee: parse(online, "Online classification fee"),
        trailerFees: trailers.map((t, i) => ({ label: t.label, amount: parse(t.amount, `Trailer row ${i + 1}`) })),
        otherFees: other,
      };
    } catch (err) {
      setMessage({ tone: "danger", text: (err as Error).message });
      return;
    }
    setBusy(true);
    try {
      await save(input);
      setMessage({ tone: "success", text: "Fee schedule saved. The public pages update within a minute." });
    } catch (err) {
      setMessage({ tone: "danger", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="divide-y divide-border">
      <Section
        title="Film classification fees"
        description="One row per running-time band. Used by the fee table and the calculator on the Classification page."
      >
        <div className="hidden gap-2 px-2.5 pr-30 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[5rem_1fr_7rem_7rem_7rem]">
          <span>Item</span>
          <span>Running time</span>
          <span>Local (₦)</span>
          <span>English (₦)</span>
          <span>Foreign (₦)</span>
        </div>
        <Rows
          rows={film}
          onChange={setFilm}
          blank={() => ({ item: "", runtime: "", local: "", english: "", foreign: "" })}
          addLabel="Add band"
        >
          {(r, set, i) => (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[5rem_1fr_7rem_7rem_7rem]">
              <input aria-label={`Row ${i + 1} item`} value={r.item} onChange={(e) => set({ item: e.target.value })} placeholder="A" className={fieldClass} />
              <input aria-label={`Row ${i + 1} running time`} value={r.runtime} onChange={(e) => set({ runtime: e.target.value })} placeholder="1–30 minutes" className={fieldClass} />
              <input aria-label={`Row ${i + 1} local-language fee`} inputMode="numeric" value={r.local} onChange={(e) => set({ local: e.target.value })} className={money} />
              <input aria-label={`Row ${i + 1} English fee`} inputMode="numeric" value={r.english} onChange={(e) => set({ english: e.target.value })} className={money} />
              <input aria-label={`Row ${i + 1} foreign fee`} inputMode="numeric" value={r.foreign} onChange={(e) => set({ foreign: e.target.value })} className={money} />
            </div>
          )}
        </Rows>
      </Section>

      <Section title="Surcharges and flat fees">
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Public exhibition surcharge (%)" htmlFor="f-sur" hint="Added on top of the film fee for cinema release.">
            <input id="f-sur" inputMode="decimal" value={surcharge} onChange={(e) => setSurcharge(e.target.value)} className={money} />
          </Field>
          <Field label="Fast-track fee (₦)" htmlFor="f-fast">
            <input id="f-fast" inputMode="numeric" value={fastTrack} onChange={(e) => setFastTrack(e.target.value)} className={money} />
          </Field>
          <Field label="Online classification fee (₦)" htmlFor="f-online">
            <input id="f-online" inputMode="numeric" value={online} onChange={(e) => setOnline(e.target.value)} className={money} />
          </Field>
        </div>
      </Section>

      <Section title="Trailer fees">
        <Rows rows={trailers} onChange={setTrailers} blank={() => ({ label: "", amount: "" })} addLabel="Add trailer fee">
          {(t, set, i) => (
            <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
              <input aria-label={`Trailer row ${i + 1} label`} value={t.label} onChange={(e) => set({ label: e.target.value })} placeholder="Trailer (up to 3 minutes)" className={fieldClass} />
              <input aria-label={`Trailer row ${i + 1} fee`} inputMode="numeric" value={t.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="₦" className={money} />
            </div>
          )}
        </Rows>
      </Section>

      <Section title="Other fees" description="Free text for the amount, so ranges and notes are allowed.">
        <Rows rows={other} onChange={setOther} blank={() => ({ label: "", value: "" })} addLabel="Add fee">
          {(o, set, i) => (
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
              <input aria-label={`Other fee ${i + 1} label`} value={o.label} onChange={(e) => set({ label: e.target.value })} placeholder="Re-classification" className={fieldClass} />
              <input aria-label={`Other fee ${i + 1} amount`} value={o.value} onChange={(e) => set({ value: e.target.value })} placeholder="50% of the original fee" className={fieldClass} />
            </div>
          )}
        </Rows>
      </Section>

      <div className="space-y-4 py-8">
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <Button type="submit" busy={busy}>
          Save fee schedule
        </Button>
      </div>
    </form>
  );
}

export default function ClassificationFeesPage() {
  const fees = useQuery(api.classificationFees.getForEditor);
  if (fees === undefined) return <Loading />;
  return (
    <div className="space-y-8">
      <PageHeader
        label="Services"
        title="Classification fees"
        lead="The fee schedule shown on the Classification page and used by its fee calculator. Saved as a whole, and every change is logged."
      />
      <FeeForm key={fees?._id ?? "new"} fees={fees} />
    </div>
  );
}
