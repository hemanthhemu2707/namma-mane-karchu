/**
 * Financial & Communication Credential Validation Helpers
 */

/**
 * Validates whether a given string is a valid UPI VPA (Virtual Payment Address).
 * Valid UPI format: username@bank (contains @, at least 2 chars before and after, no spaces, not 'NA').
 */
export function isValidUpi(upiId?: string | null): boolean {
  if (!upiId) return false;
  const clean = upiId.trim().toLowerCase();
  if (clean === 'na' || clean === 'null' || clean === 'undefined' || clean.length < 5) {
    return false;
  }
  // Standard UPI format: [alphanumeric._-]{2,}@[alphanumeric]{2,}
  const upiRegex = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/;
  return upiRegex.test(clean);
}

/**
 * Validates whether a phone / WhatsApp number is valid.
 * Standard Indian phone number: at least 10 digits (ignoring spaces, dashes, +91).
 */
export function isValidPhone(phone?: string | null): boolean {
  if (!phone) return false;
  const clean = phone.trim();
  if (clean.toLowerCase() === 'na' || clean.toLowerCase() === 'null') {
    return false;
  }
  const digitsOnly = clean.replace(/\D/g, '');
  // At least 10 digits (or 12 if country code 91 is included)
  return digitsOnly.length >= 10;
}
