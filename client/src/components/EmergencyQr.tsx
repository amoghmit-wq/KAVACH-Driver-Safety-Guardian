/**
 * Kavach — Emergency Medical QR Screen (Night Shift: Automotive HUD Minimalism)
 * Full-screen, lockscreen-style medical ID that appears WITHOUT phone unlock.
 * A bystander points any phone camera → scans QR → gets a native contact card
 * with blood group, allergies, conditions and emergency (ICE) phone numbers.
 *
 * Style: near-black matte surface, Kavach Amber accents, Sora display + Mono
 * instrument values, pulsing border frame around the QR for scannability.
 */
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  ArrowLeft,
  Droplets,
  Phone,
  Pill,
  CarFront,
  MapPin,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import {
  DEFAULT_MEDICAL_ID,
  encodeVcf,
  isMedicalIdComplete,
  loadMedicalId,
  saveMedicalId,
  type EmergencyContact,
  type MedicalId,
} from "@/lib/medicalId";
import { t, type Language } from "@/lib/i18n";

/* ---------- small inline edit dialog (Medical ID editor) ---------- */

export function MedicalIdEditor({
  onSaved,
  onClose,
}: {
  onSaved: () => void;
  onClose: () => void;
}) {
  const [data, setData] = useState<MedicalId>(() => loadMedicalId());

  const update = <K extends keyof MedicalId>(key: K, value: MedicalId[K]) =>
    setData((d) => ({ ...d, [key]: value }));

  const save = () => {
    saveMedicalId({
      ...data,
      name: data.name.trim(),
      address: data.address.trim(),
      phone: data.phone.trim(),
      vehicleNumber: data.vehicleNumber.trim().toUpperCase(),
      allergies: data.allergies.filter(Boolean),
      conditions: data.conditions.filter(Boolean),
      medications: data.medications.filter(Boolean),
      contacts: data.contacts.filter((c) => c.name || c.phone || c.relation),
    });
    onSaved();
  };

  const tagInput = (
    key: "allergies" | "conditions" | "medications",
    label: string,
  ) => {
    let pending = "";
    return (
    <div className="space-y-1.5">
      <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </label>
      <div className="flex gap-2">
        <Input
          className="bg-card border-border font-mono text-sm"
          placeholder={label.toLowerCase()}
          onChange={(e) => {
            pending = e.target.value;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const v = (e.target as HTMLInputElement).value.trim();
              if (v) {
                setData((d) => ({
                  ...d,
                  [key]: [...d[key], v],
                }));
                pending = "";
                (e.target as HTMLInputElement).value = "";
              }
            }
          }}
        />
        <Button
          variant="outline"
          size="icon"
          className="shrink-0"
          onClick={() => {
            const v = pending.trim();
            if (v) {
              pending = "";
              setData((d) => ({ ...d, [key]: [...d[key], v] }));
              const input = document.querySelector(
                `input[placeholder="${label.toLowerCase()}"]`,
              ) as HTMLInputElement | null;
              if (input) input.value = "";
            }
          }}
        >
          <User className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {data[key].filter(Boolean).map((t, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1 rounded border border-border bg-secondary px-2 py-0.5 font-mono text-xs"
          >
            {t}
            <button
              type="button"
              onClick={() =>
                setData((d) => ({
                  ...d,
                  [key]: d[key].filter((_, j) => j !== i),
                }))
              }
            >
              <X className="h-3 w-3 text-muted-foreground" />
            </button>
          </span>
        ))}
      </div>
    </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-5 rounded-lg border border-border bg-card p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-sora text-lg font-bold">Medical ID Profile</h3>
          <button onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Full Name
              </label>
              <Input
                value={data.name}
                onChange={(e) => update("name", e.target.value)}
                className="bg-card border-border font-mono text-sm"
                placeholder="Rahul Sharma"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Blood Group
              </label>
              <select
                value={data.bloodGroup}
                onChange={(e) => update("bloodGroup", e.target.value)}
                className="h-9 rounded-md border border-border bg-card px-2 font-mono text-sm"
              >
                <option value="">Select</option>
                {[
                  "A+",
                  "A-",
                  "B+",
                  "B-",
                  "AB+",
                  "AB-",
                  "O+",
                  "O-",
                ].map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Phone number</label>
              <Input
                value={data.phone}
                onChange={(e) => update("phone", e.target.value)}
                className="bg-card border-border font-mono text-sm"
                placeholder="+91 98xx xx xx xx"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Vehicle number</label>
              <Input
                value={data.vehicleNumber}
                onChange={(e) => update("vehicleNumber", e.target.value)}
                className="bg-card border-border font-mono text-sm uppercase"
                placeholder="KA 01 AB 1234"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Home address</label>
            <Input
              value={data.address}
              onChange={(e) => update("address", e.target.value)}
              className="bg-card border-border font-mono text-sm"
              placeholder="House, street, city, state"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Age
              </label>
              <Input
                value={data.age}
                onChange={(e) => update("age", e.target.value)}
                className="bg-card border-border font-mono text-sm"
                placeholder="28"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Sex
              </label>
              <select
                value={data.sex}
                onChange={(e) => update("sex", e.target.value as MedicalId["sex"])}
                className="h-9 rounded-md border border-border bg-card px-2 font-mono text-sm"
              >
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          {tagInput("allergies", "Allergies")}
          {tagInput("conditions", "Medical Conditions")}
          {tagInput("medications", "Current Medications")}

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Emergency Contacts (ICE)
            </label>
            {data.contacts.map((c, i) => (
              <div key={i} className="grid grid-cols-3 gap-2">
                <Input
                  value={c.name}
                  onChange={(e) => {
                    const contacts = [...data.contacts];
                    contacts[i] = { ...c, name: e.target.value };
                    update("contacts", contacts);
                  }}
                  className="bg-card border-border font-mono text-sm"
                  placeholder="Name"
                />
                <Input
                  value={c.phone}
                  onChange={(e) => {
                    const contacts = [...data.contacts];
                    contacts[i] = { ...c, phone: e.target.value };
                    update("contacts", contacts);
                  }}
                  className="bg-card border-border font-mono text-sm"
                  placeholder="+91 98xx xx xx xx"
                />
                <div className="flex gap-2">
                  <Input
                    value={c.relation}
                    onChange={(e) => {
                      const contacts = [...data.contacts];
                      contacts[i] = { ...c, relation: e.target.value };
                      update("contacts", contacts);
                    }}
                    className="bg-card border-border font-mono text-sm"
                    placeholder="Relation"
                  />
                  <button
                    onClick={() =>
                      update(
                        "contacts",
                        data.contacts.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <X className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                update("contacts", [
                  ...data.contacts,
                  { name: "", phone: "", relation: "" },
                ])
              }
            >
              + Add Contact
            </Button>
          </div>

          <Button onClick={save} className="w-full font-bold">
            Save Medical ID
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- QR payload helpers ---------- */

function makePayload(m: MedicalId): string {
  return encodeVcf(m);
}

/** Plain-text fallback payload if the VCF string grows beyond QR capacity. */
function makeTextPayload(m: MedicalId): string {
  const lines = [
    "KAVACH EMERGENCY MEDICAL ID",
    `NAME: ${m.name || "Driver"}`,
    ...(m.bloodGroup ? [`BLOOD: ${m.bloodGroup}`] : []),
    ...(m.phone ? [`PHONE: ${m.phone}`] : []),
    ...(m.address ? [`ADDRESS: ${m.address}`] : []),
    ...(m.vehicleNumber ? [`VEHICLE: ${m.vehicleNumber}`] : []),
    ...(m.allergies.length ? [`ALLERGIES: ${m.allergies.join(", ")}`] : []),
    ...(m.conditions.length ? [`CONDITIONS: ${m.conditions.join(", ")}`] : []),
    ...(m.medications.length
      ? [`MEDICATIONS: ${m.medications.join(", ")}`]
      : []),
    ...(m.age ? [`AGE: ${m.age} yrs`] : []),
    ...(m.sex ? [`SEX: ${m.sex}`] : []),
    ...m.contacts.map((c, i) => `ICE${i + 1} (${c.relation || "FAMILY"}): ${c.phone}`),
  ];
  return lines.join("\n");
}

function pickPayload(m: MedicalId): string {
  const vcf = makePayload(m);
  // QR alphanumeric/binary mode: keep under ~2000 bytes for reliable scanning
  return new Blob([vcf]).size < 2000 ? vcf : makeTextPayload(m);
}

/* ---------- Emergency QR Screen ---------- */

export function EmergencyQrScreen({
  onBack,
  sosActive,
  onEndAlert,
  language,
}: {
  onBack: () => void;
  sosActive?: boolean;
  onEndAlert?: () => void;
  language: Language;
}) {
  const [data, setData] = useState<MedicalId>(() => loadMedicalId());
  const [showEditor, setShowEditor] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const refresh = () => setData(loadMedicalId());

  const payload = useMemo(() => pickPayload(data), [data]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(payload, {
      width: 420,
      margin: 2,
      color: { dark: "#0a0a0a", light: "#ffffff" },
      errorCorrectionLevel: "H",
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [payload]);

  const complete = isMedicalIdComplete(data);

  return (
    <div
      className={sosActive ? "sos-red-screen" : ""}
      data-sos={sosActive ? "true" : undefined}
    >
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black text-foreground">
      {/* lockscreen-style top bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between bg-black/90 px-4 py-3 backdrop-blur">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-muted-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {sosActive ? t(language, "exitAlert") : t(language, "back")}
        </button>
        <span className="font-sora text-sm font-bold tracking-wide">
          {sosActive ? t(language, "driverUnconscious") : t(language, "emergencyAccess")}
        </span>
        <button
          onClick={() => setShowEditor(true)}
          className="font-mono text-xs uppercase tracking-widest text-primary"
        >
          {t(language, "editId")}
        </button>
      </div>

      {sosActive && (
        <div className="mx-4 mt-4 flex items-center justify-center gap-2 rounded-lg border border-alert-red/70 bg-alert-red/20 px-4 py-3 alert-strobe">
          <AlertTriangle className="h-4 w-4 shrink-0 text-alert-red" />
          <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-alert-red">
            {t(language, "crashSosScan")}
          </span>
        </div>
      )}

      <div className="mx-auto flex max-w-md flex-col items-center gap-5 px-5 py-8">
        <div className="w-full rounded-lg border border-border bg-card p-4">
          <p className="mb-1 font-sora text-sm font-bold">
            {sosActive
              ? t(language, "driverCannotRespond")
              : t(language, "scanIfFound")}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {t(language, "scanInstruction")}
          </p>
        </div>

        <div
          className="relative flex w-fit items-center justify-center rounded-xl bg-white p-4"
          style={{ boxShadow: "0 0 0 3px rgba(255,255,255,0.15), 0 0 24px rgba(255,179,47,0.35)" }}
        >
          <img
            src={qrDataUrl ?? undefined}
            alt="Emergency medical QR code"
            className="h-72 w-72 object-contain"
          />
        </div>

        <div className="w-full space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-3">
            <Droplets className="h-5 w-5 text-destructive" />
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {t(language, "bloodGroup")}
              </div>
              <div className="font-sora text-xl font-bold text-destructive">
                {data.bloodGroup || t(language, "notSet")}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <Stethoscope className="h-4 w-4 text-primary" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t(language, "driver")}
                </span>
              </div>
              <div className="font-sora text-base font-bold">
                {data.name || "—"}
              </div>
              <div className="font-mono text-xs text-muted-foreground">
                {[data.age && `${data.age} yrs`, data.sex].filter(Boolean).join(" · ") || "—"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-primary" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t(language, "allergies")}
                </span>
              </div>
              <div className="font-mono text-sm">
                {data.allergies.length ? data.allergies.join(", ") : t(language, "noneRecorded")}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-primary" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t(language, "phoneNumber")}
                </span>
              </div>
              <a href={`tel:${data.phone}`} className="font-mono text-sm text-primary">{data.phone || "—"}</a>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <CarFront className="h-4 w-4 text-primary" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t(language, "vehicleNumber")}
                </span>
              </div>
              <div className="font-mono text-sm">{data.vehicleNumber || "—"}</div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3">
            <div className="mb-1.5 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-primary" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {t(language, "homeAddress")}
              </span>
            </div>
            <div className="font-mono text-sm leading-relaxed">{data.address || "—"}</div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <Stethoscope className="h-4 w-4 text-primary" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t(language, "conditions")}
                </span>
              </div>
              <div className="font-mono text-sm">
                {data.conditions.length ? data.conditions.join(", ") : t(language, "noneRecorded")}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <Pill className="h-4 w-4 text-primary" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t(language, "medications")}
                </span>
              </div>
              <div className="font-mono text-sm">
                {data.medications.length ? data.medications.join(", ") : t(language, "noneRecorded")}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-3">
            <div className="mb-2 flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-primary" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {t(language, "emergencyContacts")}
              </span>
            </div>
            <div className="space-y-1.5">
              {data.contacts.length === 0 && (
                <div className="font-mono text-sm text-muted-foreground">
                  {t(language, "noneRecorded")}
                </div>
              )}
              {data.contacts.map((c, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="font-sora text-sm font-semibold">
                    {c.name || "Contact"}
                    {c.relation && (
                      <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                        · {c.relation}
                      </span>
                    )}
                  </span>
                  <a
                    href={`tel:${c.phone}`}
                    className="font-mono text-sm text-primary"
                  >
                    {c.phone || "—"}
                  </a>
                </div>
              ))}
            </div>
          </div>

          {sosActive && onEndAlert && (
            <div className="pt-1">
              <button
                onClick={onEndAlert}
                className="w-full rounded-lg border-2 border-nominal/60 bg-nominal/10 py-4 text-center text-sm font-extrabold uppercase tracking-[0.15em] text-nominal transition-all duration-150 active:scale-[0.97] hover:bg-nominal/20"
              >
                {t(language, "endAlert")}
              </button>
              <p className="mt-2 text-center font-mono text-[10px] text-muted-foreground">
                {t(language, "endAlertHelp")}
              </p>
            </div>
          )}

          {!complete && (
            <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/10 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="font-mono text-xs text-muted-foreground">
                {t(language, "qrIncomplete")}
              </p>
            </div>
          )}
        </div>
      </div>

      {showEditor && (
        <MedicalIdEditor
          onSaved={() => {
            setShowEditor(false);
            refresh();
          }}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
    </div>
  );
}
