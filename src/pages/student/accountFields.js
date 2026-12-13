// Account details that can be edited on both the sticker application and My Profile.
// `clean` turns the typed text into what is sent.

// "0917 123 4567" or "+63 917 123 4567" -> "+639171234567", how the API saves it.
function toE164(value) {
  const digits = value.replace(/[\s().-]/g, '')
  if (digits.startsWith('09')) return `+63${digits.slice(1)}`
  if (digits.startsWith('63')) return `+${digits}`
  return digits
}

export const LICENSE_FIELD = {
  name: 'licenseNumber',
  label: 'Driver’s license number',
  placeholder: 'e.g. N01-12-345678',
  clean: (value) => value.replace(/\s/g, '').toUpperCase(),
  pattern: /^[A-Z0-9-]{5,20}$/,
  message: 'Use 5 to 20 letters, numbers or hyphens.',
}

export const MOBILE_FIELD = {
  name: 'contactNumber',
  label: 'Mobile number',
  placeholder: '09XX XXX XXXX',
  type: 'tel',
  autoComplete: 'tel',
  clean: toE164,
  pattern: /^\+639\d{9}$/,
  message: 'Enter an 11-digit mobile number starting with 09.',
}
