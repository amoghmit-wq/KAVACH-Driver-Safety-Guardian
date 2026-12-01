/**
 * KAVACH — First-use Driver Enrollment.
 * Style: Night Shift Automotive HUD Minimalism — a console arming sequence,
 * with profile channels presented as safety instrumentation rather than a
 * consumer form. The completed local profile powers the responder QR payload.
 */
import { useState } from "react";
import { AlertTriangle, Check, HeartPulse, Languages, LockKeyhole, MapPin, Phone, Plus, QrCode, Radio, Shield, ShieldCheck, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  BLOOD_GROUPS,
  isMedicalIdComplete,
  loadMedicalId,
  saveMedicalId,
  type MedicalId,
} from "@/lib/medicalId";
import { t, type Language } from "@/lib/i18n";

type TagField = "allergies" | "conditions" | "medications";

export default function DriverEnrollment({
  language,
  onToggleLanguage,
  onComplete,
}: {
  language: Language;
  onToggleLanguage: () => void;
  onComplete: () => void;
}) {
  const [data, setData] = useState<MedicalId>(() => {
    const saved = loadMedicalId();
    return { ...saved, contacts: saved.contacts.length ? saved.contacts : [{ name: "", phone: "", relation: "" }] };
  });
  const [pendingTags, setPendingTags] = useState<Record<TagField, string>>({ allergies: "", conditions: "", medications: "" });
  const [error, setError] = useState("");
  const tr = (key: string) => t(language, key);
  const profileReady = isMedicalIdComplete(data);
  const channelClass = "h-11 rounded-none border-border/75 border-l-2 border-l-muted-foreground/35 bg-[oklch(0.115_0.01_265/0.88)] font-mono tracking-[0.055em] placeholder:text-muted-foreground/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)] transition-colors duration-150 focus-visible:border-kavach focus-visible:border-l-kavach focus-visible:bg-black/70 focus-visible:ring-1 focus-visible:ring-kavach/25";

  const update = <K extends keyof MedicalId>(key: K, value: MedicalId[K]) =>
    setData((profile) => ({ ...profile, [key]: value }));

  const addTag = (field: TagField) => {
    const value = pendingTags[field].trim();
    if (!value || data[field].includes(value)) return;
    update(field, [...data[field], value]);
    setPendingTags((tags) => ({ ...tags, [field]: "" }));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const profile: MedicalId = {
      ...data,
      name: data.name.trim(),
      address: data.address.trim(),
      phone: data.phone.trim(),
      vehicleNumber: data.vehicleNumber.trim().toUpperCase(),
      allergies: data.allergies.filter(Boolean),
      conditions: data.conditions.filter(Boolean),
      medications: data.medications.filter(Boolean),
      contacts: data.contacts.map((contact) => ({
        name: contact.name.trim(),
        phone: contact.phone.trim(),
        relation: contact.relation.trim(),
      })).filter((contact) => contact.name || contact.phone || contact.relation),
    };

    if (!isMedicalIdComplete(profile)) {
      setError(tr("enrollmentRequired"));
      return;
    }

    saveMedicalId(profile);
    onComplete();
  };

  const tagEditor = (field: TagField, label: string, placeholder: string) => (
    <div className="space-y-2">
      <label className="instr-label text-foreground/65">{label}</label>
      <div className="flex gap-2">
        <Input
          value={pendingTags[field]}
          onChange={(event) => setPendingTags((tags) => ({ ...tags, [field]: event.target.value }))}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addTag(field);
            }
          }}
          placeholder={placeholder}
          className={`${channelClass} text-sm`}
        />
        <Button type="button" variant="outline" size="icon" className="rounded-none border-kavach/35 bg-kavach/5 text-kavach hover:bg-kavach/15" onClick={() => addTag(field)} aria-label={`Add ${label}`}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {data[field].length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {data[field].map((value, index) => (
            <span key={`${field}-${value}-${index}`} className="inline-flex items-center gap-1 rounded border border-kavach/35 bg-kavach/10 px-2 py-1 font-mono text-xs text-foreground/85">
              {value}
              <button type="button" onClick={() => update(field, data[field].filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove ${value}`}>
                <X className="h-3 w-3 text-muted-foreground" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-background px-4 py-6 sm:px-8 sm:py-10">
      <div className="pointer-events-none absolute inset-0 opacity-16 [background-image:linear-gradient(oklch(0.78_0.16_75/0.08)_1px,transparent_1px),linear-gradient(90deg,oklch(0.78_0.16_75/0.08)_1px,transparent_1px)] [background-size:52px_52px]" />
      <div className="relative mx-auto max-w-7xl">
        <header className="flex items-center justify-between border-b border-border/80 pb-5">
          <div className="flex items-center gap-3">
            <div className="relative flex h-12 w-12 items-center justify-center border border-kavach/75 bg-kavach/10 text-kavach shadow-[0_0_0_4px_oklch(0.78_0.16_70/0.05)]"><span className="absolute inset-1 border border-kavach/25" /><Shield className="relative h-6 w-6" /><span className="absolute -bottom-1.5 bg-background px-1 font-mono text-[6px] font-bold tracking-[0.16em] text-kavach">KAVACH</span></div>
            <div>
              <p className="instr-value text-lg font-bold uppercase tracking-[0.22em]">KAVACH</p>
              <p className="instr-label mt-1 text-kavach">{tr("enrollmentKicker")}</p>
            </div>
          </div>
          <button type="button" onClick={onToggleLanguage} className="panel flex items-center gap-1.5 px-3 py-2 text-kavach hover:border-kavach/60" title={tr("switchLanguage")}>
            <Languages className="h-3.5 w-3.5" />
            <span className="instr-value text-[10px] font-bold">{language === "en" ? "EN → हि" : "हि → EN"}</span>
          </button>
        </header>

        <div className="mt-7 grid gap-6 lg:grid-cols-[0.88fr_1.32fr]">
          <aside className="panel relative flex min-h-[34rem] flex-col overflow-hidden border-border/85 bg-[linear-gradient(165deg,oklch(0.16_0.02_265/0.86),oklch(0.105_0.008_265/0.96)_62%)] p-6 lg:min-h-full">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-border/85 to-transparent" />
            <div className="pointer-events-none absolute right-5 top-5 flex flex-col items-center gap-1.5" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-kavach shadow-[0_0_12px_rgba(245,166,35,0.8)]" />
              <span className="h-7 w-px bg-kavach/45" />
              <span className="h-1.5 w-1.5 rounded-full bg-kavach/35" />
              <span className="h-7 w-px bg-kavach/25" />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
            </div>
            <div className={`relative flex h-20 w-20 items-center justify-center border text-kavach shadow-[0_0_0_7px_oklch(0.78_0.16_75/0.05)] ${profileReady ? "border-nominal/70 bg-nominal/10" : "border-kavach/80 bg-kavach/10"}`}>
              <span className="absolute inset-1 border border-current opacity-25" />
              <Shield className="relative h-10 w-10" />
              <span className="absolute -bottom-2 bg-background px-2 font-mono text-[8px] font-bold tracking-[0.16em] text-current">{profileReady ? "READY" : "ARMING"}</span>
            </div>
            <p className="mt-5 instr-label text-kavach">{tr("enrollmentStep")}</p>
            <h1 className="mt-2 font-sora text-2xl font-bold uppercase leading-tight tracking-[-0.04em] text-foreground">{tr("enrollmentTitle")}</h1>
            <p className="mt-3 max-w-[18rem] font-mono text-xs leading-relaxed text-foreground/60">{tr("enrollmentSubtitle")}</p>
            <div className="mt-6 border-y border-border/70 py-4 font-mono text-xs leading-relaxed text-muted-foreground">
              <span className="mr-2 text-kavach">01</span>{tr("enrollmentPrivacy")}
            </div>
            <div className="mt-5 flex gap-2 text-xs text-nominal"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><span>{tr("enrollmentQrNote")}</span></div>
            <div className="mt-7 border-y border-border/70 py-4">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.13em] text-foreground/55">
                <span className="flex items-center gap-1.5"><Radio className="h-3.5 w-3.5 text-kavach" />ARMING RAIL</span><span className={profileReady ? "text-nominal" : "text-kavach"}>{profileReady ? "READY / 03" : "STEP 01 / 03"}</span>
              </div>
              <div className="mt-3 flex gap-2" aria-label="Arming sequence progress">
                {["PAYLOAD", "VERIFY", "ARM"].map((step, index) => <div key={step} className="min-w-0 flex-1"><div className={`h-1 ${index === 0 || profileReady ? "bg-kavach" : "bg-border"}`} /><span className={`mt-1.5 block font-mono text-[8px] tracking-[0.11em] ${index === 0 || profileReady ? "text-kavach" : "text-muted-foreground/55"}`}>{`0${index + 1} ${step}`}</span></div>)}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-px overflow-hidden border border-border/75 bg-border/70">
              <div className="bg-card p-2.5"><Shield className="mb-1.5 h-3.5 w-3.5 text-kavach" /><p className="instr-label text-[8px]">{tr("profileState")}</p><p className={`mt-1 font-mono text-[10px] font-bold ${profileReady ? "text-nominal" : "text-kavach"}`}>{profileReady ? tr("verified") : tr("pending")}</p></div>
              <div className="bg-card p-2.5"><QrCode className="mb-1.5 h-3.5 w-3.5 text-nominal/85" /><p className="instr-label text-[8px]">{tr("responderPayload")}</p><p className="mt-1 font-mono text-[10px] font-bold text-nominal/85">QR · H</p></div>
              <div className="bg-card p-2.5"><LockKeyhole className="mb-1.5 h-3.5 w-3.5 text-muted-foreground" /><p className="instr-label text-[8px]">{tr("sosLink")}</p><p className="mt-1 font-mono text-[10px] font-bold text-muted-foreground">{tr("afterCheck")}</p></div>
            </div>
            <div className="mt-7 flex min-h-72 flex-1 flex-col border-l border-dashed border-border pl-4 font-mono">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.16em] text-foreground/55"><span>ARMING BUS CONTINUITY</span><span className="rounded-sm border border-nominal/35 bg-nominal/10 px-1.5 py-0.5 text-[8px] text-nominal">LIVE</span></div>
              <div className="mt-3 border-y border-border/75 py-3">
                <div className="flex items-center justify-between text-[8px] uppercase tracking-[0.14em] text-muted-foreground"><span>Shield beacon</span><span className="text-nominal">NOMINAL</span></div>
                <div className="mt-3 flex h-9 items-end gap-1 border-b border-border/60 pb-1" aria-hidden="true">
                  {[8, 16, 10, 22, 14, 30, 18, 12, 26, 16, 32, 20].map((height, index) => <span key={index} className={`w-full ${index === 5 ? "bg-kavach" : index === 10 ? "bg-nominal/65" : "bg-muted-foreground/25"}`} style={{ height: `${height}px` }} />)}
                </div>
                <div className="mt-2 flex items-center justify-between text-[8px] uppercase tracking-[0.12em] text-muted-foreground"><span>BUS_PULSE / 08 MS</span><span>LOCAL</span></div>
              </div>
              <div className="mt-4 grid flex-1 content-between border-y border-border/60 py-3 text-[9px] uppercase tracking-[0.12em]">
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b border-border/45 py-2"><span className="text-foreground/40">01</span><span className="text-foreground/65">QR payload hash</span><span className="text-nominal">STAGED</span></div>
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b border-border/45 py-2"><span className="text-foreground/40">02</span><span className="text-foreground/65">Medical signal matrix</span><span className="text-foreground/50">QUEUED</span></div>
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b border-border/45 py-2"><span className="text-foreground/40">03</span><span className="text-foreground/65">ICE routing beacon</span><span className="text-kavach">PENDING</span></div>
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b border-border/45 py-2"><span className="text-foreground/40">04</span><span className="text-foreground/65">Lockscreen shield</span><span className="text-foreground/50">SEALED</span></div>
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 py-2"><span className="text-foreground/40">05</span><span className="text-foreground/65">SOS relay route</span><span className="text-foreground/50">STANDBY</span></div>
              </div>
              <div className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                <span className="text-kavach">01</span><span>Payload channels routed</span>
                <span className="text-foreground/45">02</span><span>Medical signal matrix queued</span>
                <span className="text-foreground/45">03</span><span>ICE responder bus pending</span>
              </div>
            </div>
            <div className="mt-6 border-t border-border pt-3 font-mono">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.16em] text-muted-foreground"><span>RESPONDER BUS</span><span className={profileReady ? "text-nominal" : "text-kavach"}>{profileReady ? "LINKED" : "AWAITING INPUT"}</span></div>
              <div className="mt-3 grid grid-cols-2 gap-px border border-border bg-border text-[10px]">
                <div className="bg-black/55 p-2"><p className="instr-label text-[8px]">QR CHANNEL</p><p className="mt-1 text-kavach">LOCKSCREEN</p></div>
                <div className="bg-black/55 p-2"><p className="instr-label text-[8px]">SOS ROUTE</p><p className="mt-1 text-foreground/75">ARM AFTER VERIFY</p></div>
              </div>
            </div>
          </aside>

          <form onSubmit={submit} className="panel relative overflow-hidden border-border/85 bg-[linear-gradient(90deg,rgba(255,255,255,0.012)_1px,transparent_1px),linear-gradient(rgba(255,255,255,0.008)_1px,transparent_1px)] bg-[size:56px_56px] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] sm:p-7">
            <div className="absolute bottom-0 left-0 top-0 w-px bg-gradient-to-b from-transparent via-border/85 to-transparent" />
              <div className={`mb-7 border bg-black/70 p-1 shadow-[0_0_0_5px_rgba(255,255,255,0.012)] ${profileReady ? "border-nominal/45" : "border-kavach/65"}`}>
              <div className="flex items-center justify-between border-b border-border/70 px-3 py-2"><span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-foreground/70"><Shield className={`h-3.5 w-3.5 ${profileReady ? "text-nominal" : "text-kavach"}`} />System readiness matrix</span><span className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-foreground/60">ARM_SEQ / 01</span></div>
                <div className="flex items-center gap-4 border-b border-border/70 px-3 py-4">
                <div className={`relative flex h-14 w-14 shrink-0 items-center justify-center border shadow-[0_0_0_4px_rgba(255,255,255,0.015)] ${profileReady ? "border-nominal/55 bg-nominal/10 text-nominal" : "border-kavach/75 bg-kavach/10 text-kavach"}`}><span className="absolute inset-1 border border-current opacity-20" /><Shield className="relative h-7 w-7" /></div>
                <div><p className="instr-label text-[8px] text-foreground/45">PRIMARY SYSTEM STATE</p><p className={`mt-0.5 font-sora text-2xl font-bold uppercase tracking-[0.05em] sm:text-3xl ${profileReady ? "text-nominal" : "text-kavach"}`}>{profileReady ? "Console armed" : "Responder profile pending"}</p><p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">ARM BLOCKED UNTIL QR / ICE CHANNELS VERIFY</p></div>
              </div>
              <div className="grid grid-cols-3 gap-px bg-border">
                <div className="bg-[oklch(0.12_0.01_265)] px-3 py-3"><QrCode className="mb-2 h-3.5 w-3.5 text-foreground/55" /><p className="instr-label text-[8px]">{tr("responderPayload")}</p><p className="mt-1 font-mono text-sm font-bold tracking-wide text-foreground/85">QR / ICE</p></div>
                <div className="bg-[oklch(0.12_0.01_265)] px-3 py-3"><Radio className="mb-2 h-3.5 w-3.5 text-foreground/55" /><p className="instr-label text-[8px]">{tr("sosLink")}</p><p className="mt-1 font-mono text-sm font-bold tracking-wide text-muted-foreground">STANDBY</p></div>
                <div className="bg-[oklch(0.12_0.01_265)] px-3 py-3"><LockKeyhole className={`mb-2 h-3.5 w-3.5 ${profileReady ? "text-nominal" : "text-kavach"}`} /><p className="instr-label text-[8px]">{tr("consoleLock")}</p><p className={`mt-1 font-mono text-sm font-bold tracking-wide ${profileReady ? "text-nominal" : "text-kavach"}`}>{profileReady ? tr("verified") : tr("pending")}</p></div>
              </div>
            </div>
            <div className="mb-5 grid grid-cols-[1fr_auto] border-y border-border/80 bg-black/20 py-2.5 font-mono text-[9px] uppercase tracking-[0.15em]"><span className="pl-1 text-muted-foreground">CHANNEL MATRIX · ID / MEDICAL / ICE</span><span className="border-l border-kavach/45 bg-kavach/10 px-3 font-bold text-kavach">ACTIVE ARM STEP · 01 / 03</span></div>
            <div className="flex items-start gap-3 border-b border-border/70 pb-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-kavach/45 bg-kavach/10 text-kavach"><UserRound className="h-4 w-4" /></div>
              <div><p className="instr-label text-kavach">CHANNEL_01 · ACTIVE RESPONDER INPUT</p><h2 className="mt-1 font-sora text-lg font-bold uppercase tracking-wide">{tr("identityAndVehicle")}</h2><p className="mt-1 font-mono text-xs text-muted-foreground">{tr("requiredFields")}</p></div>
            </div>

            <div className="mt-6 grid gap-5">
              <section className="relative overflow-hidden border border-border/75 bg-black/20 p-4 shadow-[inset_3px_0_0_oklch(0.78_0.16_70/0.24)] sm:p-5">
                <div className="pointer-events-none absolute right-4 top-4 flex h-8 w-8 items-center justify-center border border-border/70 text-foreground/25"><Shield className="h-3.5 w-3.5" /></div>
                <div className="mb-4 flex items-center justify-between border-b border-border/75 pb-3 pr-10 font-mono text-[9px] uppercase tracking-[0.14em]"><span className="text-foreground/60">PAYLOAD_01 · IDENTITY / VEHICLE</span><span className="text-kavach">CHANNEL ACQUISITION</span></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2"><span className="instr-label text-foreground/65">ID_01 · {tr("fullName")}</span><Input required value={data.name} onChange={(event) => update("name", event.target.value)} placeholder="Rahul Sharma" className={channelClass} /></label>
                  <label className="space-y-2"><span className="instr-label text-foreground/65">ID_02 · {tr("phoneNumber")}</span><Input required type="tel" value={data.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+91 98765 43210" className={channelClass} /></label>
                </div>
                <label className="mt-4 block space-y-2"><span className="instr-label text-foreground/65">ID_03 · {tr("homeAddress")}</span><Input required value={data.address} onChange={(event) => update("address", event.target.value)} placeholder="House, street, city, state" className={channelClass} /></label>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="space-y-2"><span className="instr-label text-foreground/65">VEH_01 · {tr("vehicleNumber")}</span><Input required value={data.vehicleNumber} onChange={(event) => update("vehicleNumber", event.target.value)} placeholder="KA 01 AB 1234" className={`${channelClass} uppercase`} /></label>
                  <label className="space-y-2"><span className="instr-label text-foreground/65">MED_00 · {tr("bloodGroup")}</span><select required value={data.bloodGroup} onChange={(event) => update("bloodGroup", event.target.value)} className="h-11 w-full rounded-none border border-border/75 border-l-2 border-l-muted-foreground/35 bg-black/55 px-3 font-mono text-sm tracking-[0.03em] focus:border-kavach/70 focus:border-l-kavach focus:outline-none"><option value="">{tr("selectBloodGroup")}</option>{BLOOD_GROUPS.map((blood) => <option key={blood} value={blood}>{blood}</option>)}</select></label>
                  <label className="space-y-2"><span className="instr-label text-foreground/65">ID_04 · {tr("age")}</span><Input inputMode="numeric" value={data.age} onChange={(event) => update("age", event.target.value)} placeholder="28" className={channelClass} /></label>
                </div>
                <label className="mt-4 block space-y-2 sm:max-w-[calc(33.333%-0.7rem)]"><span className="instr-label text-foreground/65">ID_05 · {tr("sex")}</span><select value={data.sex} onChange={(event) => update("sex", event.target.value as MedicalId["sex"])} className="h-11 w-full rounded-none border border-border/75 border-l-2 border-l-muted-foreground/35 bg-black/55 px-3 font-mono text-sm tracking-[0.03em] focus:border-kavach/70 focus:border-l-kavach focus:outline-none"><option value="">{tr("select")}</option><option value="Male">{tr("male")}</option><option value="Female">{tr("female")}</option><option value="Other">{tr("other")}</option></select></label>
              </section>

              <div className="relative grid gap-5 overflow-hidden border-y border-border/75 bg-black/15 px-4 py-5 shadow-[inset_3px_0_0_oklch(0.34_0.01_265/0.65)]">
                <div className="pointer-events-none absolute right-4 top-4 flex h-8 w-8 items-center justify-center border border-border/70 text-foreground/25"><HeartPulse className="h-3.5 w-3.5" /></div>
                <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-4"><div className="flex items-center gap-2"><HeartPulse className="h-4 w-4 text-nominal/80" /><div><p className="instr-label text-foreground/60">PAYLOAD_02 · MEDICAL SIGNALS</p><h3 className="mt-0.5 font-sora font-bold uppercase tracking-wide">{tr("medicalInformation")}</h3></div></div><span className="font-mono text-[9px] uppercase tracking-[0.13em] text-muted-foreground">RESPONSE DATA</span></div>
                {tagEditor("allergies", tr("allergies"), tr("allergiesPlaceholder"))}
                {tagEditor("conditions", tr("conditions"), tr("conditionsPlaceholder"))}
                {tagEditor("medications", tr("medications"), tr("medicationsPlaceholder"))}
              </div>

              <div className="relative border-b border-border/75 bg-black/10 px-4 pb-5 pt-5 shadow-[inset_3px_0_0_oklch(0.34_0.01_265/0.65)]">
                <div className="pointer-events-none absolute right-4 top-4 flex h-8 w-8 items-center justify-center border border-border/70 text-foreground/25"><Radio className="h-3.5 w-3.5" /></div>
                <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4"><div><div className="flex items-center gap-2"><Phone className="h-4 w-4 text-foreground/60" /><div><p className="instr-label text-foreground/60">PAYLOAD_03 · ICE ROUTING</p><h3 className="mt-0.5 font-sora font-bold uppercase tracking-wide">{tr("emergencyContacts")}</h3></div></div><p className="mt-2 font-mono text-xs text-muted-foreground">{tr("emergencyContactsHelp")}</p></div><span className="font-mono text-[9px] uppercase tracking-[0.13em] text-muted-foreground">ROUTE CHECK</span></div>
                <div className="mt-4 space-y-3">
                  {data.contacts.map((contact, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_0.8fr_auto]"><Input value={contact.name} onChange={(event) => { const contacts = [...data.contacts]; contacts[index] = { ...contact, name: event.target.value }; update("contacts", contacts); }} placeholder={tr("contactName")} className={channelClass} /><Input type="tel" value={contact.phone} onChange={(event) => { const contacts = [...data.contacts]; contacts[index] = { ...contact, phone: event.target.value }; update("contacts", contacts); }} placeholder="+91 98765 43210" className={channelClass} /><Input value={contact.relation} onChange={(event) => { const contacts = [...data.contacts]; contacts[index] = { ...contact, relation: event.target.value }; update("contacts", contacts); }} placeholder={tr("relation")} className={channelClass} /><Button type="button" variant="outline" size="icon" onClick={() => update("contacts", data.contacts.filter((_, itemIndex) => itemIndex !== index))} aria-label={tr("removeContact")}><X className="h-4 w-4" /></Button></div>)}
                </div>
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => update("contacts", [...data.contacts, { name: "", phone: "", relation: "" }])}><Plus className="mr-1.5 h-3.5 w-3.5" />{tr("addFamilyContact")}</Button>
              </div>
            </div>

            {error && <div className="mt-5 flex items-start gap-2 border border-alert-red/45 bg-alert-red/10 p-3 font-mono text-xs text-alert-red"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</div>}
            <Button type="submit" className="mt-6 h-12 w-full border border-kavach/70 bg-kavach font-mono font-bold uppercase tracking-[0.14em] text-primary-foreground shadow-[0_0_24px_oklch(0.78_0.16_70/0.18)] hover:brightness-110"><Shield className="mr-2 h-4 w-4" />{tr("completeEnrollment")}</Button>
            <div className="mt-3 flex items-start gap-2 font-mono text-[10px] leading-relaxed text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kavach" />{tr("profileStoredLocally")}</div>
          </form>
        </div>
      </div>
    </main>
  );
}
