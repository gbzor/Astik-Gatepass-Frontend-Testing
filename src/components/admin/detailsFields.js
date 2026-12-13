import { formatAllowedDays, localMobile, VEHICLE_TYPE_LABEL } from "../../utils";

// Label/value lists for <InfoSection>, shared by the applicant and record details pages.
// Labels follow the admin design (Applicant Information / Vehicle Information).

// Admin view of `application.applicant` (docs/API.md "The application object").
export function applicantFields(applicant) {
  const a = applicant ?? {};
  const isFaculty = a.role === "faculty";
  const fields = [
    { label: "Name", value: a.fullName },
    { label: "ID number", value: a.schoolId },
    { label: "Email", value: a.email, href: a.email ? `mailto:${a.email}` : undefined },
    isFaculty ? { label: "Department", value: a.department } : { label: "Course", value: a.program },
    { label: "Contact no.", value: localMobile(a.contactNumber) },
    { label: "Affiliation", value: a.role ? a.role.toUpperCase() : "" },
  ];
  // Only shown while it blocks approval: an admin must check the faculty ID (HR Office) first.
  if (isFaculty && a.roleVerified === false) {
    fields.push({ label: "Faculty role", value: "Not confirmed yet" });
  }
  return fields;
}

// What the sticker restriction says for an application: the allowed days once approved.
export function stickerRestriction(application) {
  if (application?.status === "pending") return "Set when approved";
  if (!application?.stickerNumber) return "";
  return formatAllowedDays(application.allowedDays);
}

// `application.vehicle`, plus the sticker restriction (allowed days)
export function vehicleFields(vehicle, application) {
  const v = vehicle ?? {};
  return [
    { label: "Vehicle type", value: VEHICLE_TYPE_LABEL[v.type] ?? v.type },
    { label: "Brand", value: [v.make, v.model].filter(Boolean).join(" ") },
    { label: "Plate no.", value: v.plateNumber },
    { label: "Sticker restriction", value: stickerRestriction(application) },
  ];
}

// "2026–2027": the school years a sticker covers, from its approval to its expiry date.
export function stickerValidation(application) {
  const year = (value) => (value ? new Date(value).getFullYear() : null);
  const from = year(application?.reviewedAt);
  const to = year(application?.expiresAt);
  if (!to) return "";
  return from && from !== to ? `${from}–${to}` : String(to);
}
