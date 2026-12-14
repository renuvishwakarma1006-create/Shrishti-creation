/** Pure input checks for the customer account forms (no React, no network, unit-tested). */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Please enter your email address.';
  if (email.length > 254 || !EMAIL.test(email)) return 'Please enter a valid email address.';
  return null;
}

/** At least 8 characters with a letter and a number; at most 72 (the bcrypt limit Supabase uses). */
export function validatePassword(value: string): string | null {
  if (value.length < 8) return 'Use at least 8 characters.';
  if (value.length > 72) return 'Use at most 72 characters.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Include at least one letter and one number.';
  return null;
}

/** 0 (empty) to 4 (strong): length, mixed case, digit, symbol. Only a hint; validatePassword is the rule. */
export function passwordStrength(value: string): number {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(4, score);
}

export function validateName(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Please enter your name.';
  if (name.length > 80) return 'Please use 80 characters or fewer.';
  return null;
}

/** Optional. Accepts 10 digits, with an optional +91 / 91 / 0 prefix, spaces and dashes. */
export function validatePhone(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/[\s()-]/g, '').replace(/^\+/, '');
  if (!/^\d{10,15}$/.test(digits)) return 'Enter a valid phone number (10 digits).';
  return null;
}

/**
 * Only same-site paths may be used as a post-login destination, so a crafted link can never send a
 * customer to another website. Anything else falls back to `fallback`.
 */
export function safeNext(value: string | null | undefined, fallback = '/account'): string {
  // eslint-disable-next-line no-control-regex
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001F]/.test(value)) return fallback;
  if (/^\/(login|signup|forgot-password|reset-password)(\/|\?|$)/.test(value)) return fallback;
  return value;
}

/** Friendly text for Supabase Auth errors. Login failures never reveal whether an email exists. */
export function friendlyAuthError(message: string, kind: 'login' | 'signup' | 'reset' | 'update'): string {
  const text = message.toLowerCase();
  if (text.includes('rate limit') || text.includes('too many') || text.includes('over_email_send_rate_limit')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  // Supabase Auth bot protection is switched on but no CAPTCHA token was sent: nobody can sign in, and the cause is not the customer's email or password.
  if (text.includes('captcha')) return 'Sign-in is temporarily unavailable. Please try again in a few minutes, or message the studio on WhatsApp and we will help.';
  if (text.includes('failed to fetch') || text.includes('network') || text.includes('fetch')) {
    return 'We could not reach the server. Please check your connection and try again.';
  }
  if (kind === 'login') {
    if (text.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the confirmation link.';
    return 'Incorrect email or password.';
  }
  if (text.includes('weak') || text.includes('password')) return 'That password is not accepted. Use at least 8 characters with a letter and a number.';
  if (kind === 'update' && (text.includes('session') || text.includes('jwt'))) return 'Your session has expired. Please log in again.';
  return 'Something went wrong. Please try again.';
}
