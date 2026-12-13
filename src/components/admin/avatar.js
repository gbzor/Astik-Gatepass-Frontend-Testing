// Initials and a stable colour for the round name avatars on the admin pages.

const TITLES = /\b(dr|prof|engr|atty|mr|mrs|ms)\.?\s/gi;

// "Dr. Ana Reyes" -> "AR"
export function initials(name = "") {
  const parts = String(name).replace(TITLES, "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// The same name always gets the same tone from `tones`.
export function avatarTone(name = "", tones) {
  let sum = 0;
  for (const ch of String(name)) sum += ch.charCodeAt(0);
  return tones[sum % tones.length];
}
