/**
 * Kavach — Emergency Medical ID (Night Shift: Automotive HUD Minimalism)
 * Stores the driver's critical medical details locally and encodes them into
 * a QR code that any bystander can scan without unlocking the phone.
 *
 * Design notes:
 * - Data persists in localStorage (no account required — prototype scope).
 * - The QR encodes a vCard (VCF) payload so any phone camera decodes it into
 *   a native contact with the blood group, allergies and ICE contacts.
 * - A human-readable Medical ID card is also rendered on the QR screen.
 */

export interface EmergencyContact {
  name: string;
  phone: string;
  relation: string;
}

export interface MedicalId {
  name: string;
  address: string;
  phone: string;
  vehicleNumber: string;
  bloodGroup: string;
  allergies: string[];
  conditions: string[];
  medications: string[];
  age: string;
  sex: "Male" | "Female" | "Other" | "";
  contacts: EmergencyContact[];
}

export const DEFAULT_MEDICAL_ID: MedicalId = {
  name: "",
  address: "",
  phone: "",
  vehicleNumber: "",
  bloodGroup: "",
  allergies: [],
  conditions: [],
  medications: [],
  age: "",
  sex: "",
  contacts: [],
};

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

const STORAGE_KEY = "kavach-medical-id-v1";

export function loadMedicalId(): MedicalId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MEDICAL_ID;
    const parsed = JSON.parse(raw) as MedicalId;
    return { ...DEFAULT_MEDICAL_ID, ...parsed };
  } catch {
    return DEFAULT_MEDICAL_ID;
  }
}

export function saveMedicalId(data: MedicalId): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** Encode the medical summary as a VCF 3.0 QR payload (decodes into a contact). */
export function encodeVcf(m: MedicalId): string {
  const escapeVcf = (value: string) =>
    value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, " ");
  const lines: string[] = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVcf(m.name || "Kavach Driver")}`,
    `N:${escapeVcf(m.name || "Kavach Driver")};;;;`,
  ];
  if (m.phone) lines.push(`TEL;TYPE=CELL:${escapeVcf(m.phone)}`);
  if (m.address) lines.push(`ADR;TYPE=HOME:;;${escapeVcf(m.address)};;;;`);
  const notes: string[] = [];
  if (m.vehicleNumber) notes.push(`VEHICLE: ${m.vehicleNumber}`);
  if (m.bloodGroup) notes.push(`BLOOD: ${m.bloodGroup}`);
  if (m.allergies.length) notes.push(`ALLERGIES: ${m.allergies.join(", ")}`);
  if (m.conditions.length) notes.push(`CONDITIONS: ${m.conditions.join(", ")}`);
  if (m.medications.length) notes.push(`MEDICATIONS: ${m.medications.join(", ")}`);
  if (m.age || m.sex) notes.push(`PROFILE: ${[m.age && `${m.age} yrs`, m.sex].filter(Boolean).join(" · ")}`);
  if (notes.length) lines.push(`NOTE:${notes.join(" / ")}`);
  m.contacts.forEach((c) => {
    lines.push(`TEL;TYPE=${escapeVcf(c.relation || "ICE")}:${escapeVcf(c.phone)}`);
    lines.push(`X-ABLABEL:${c.relation || "Emergency Contact"}`);
  });
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

export function isMedicalIdComplete(m: MedicalId): boolean {
  return Boolean(
    m.name &&
      m.address &&
      m.phone &&
      m.vehicleNumber &&
      m.bloodGroup &&
      m.contacts.some((c) => c.phone),
  );
}
