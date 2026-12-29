const COMMON_PASSWORDS = new Set([
  'password', 'password123', 'password1234', 'admin123', 'qwerty', 'qwerty123',
  'letmein', 'welcome', 'welcome123', 'adhar', 'adhar123', '12345678', '123456789',
]);

export const MIN_PASSWORD_LENGTH = 8;

export const assessPassword = (password = '') => {
  const value = String(password);
  const checks = {
    length: value.length >= MIN_PASSWORD_LENGTH,
    long: value.length >= 12,
    lowercase: /[a-z]/.test(value),
    uppercase: /[A-Z]/.test(value),
    number: /\d/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
    common: COMMON_PASSWORDS.has(value.toLowerCase()),
  };
  const diversity = [checks.lowercase, checks.uppercase, checks.number, checks.symbol].filter(Boolean).length;
  const score = checks.common ? 0 : (checks.length ? 1 : 0) + (checks.long ? 1 : 0) + diversity;
  const strength = !checks.length || checks.common || score < 3 ? 'Weak' : score < 5 ? 'Medium' : 'Strong';
  const hints = [];
  if (!checks.length) hints.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  else if (!checks.long) hints.push('Use 12 or more characters for a stronger password.');
  if (diversity < 3) hints.push('Add a mix of uppercase, lowercase, numbers, and symbols.');
  if (checks.common) hints.push('Avoid common or easily guessed passwords.');
  return { strength, score, hints, checks };
};

export const validatePassword = (password) => {
  const assessment = assessPassword(password);
  return assessment.strength === 'Weak'
    ? { valid: false, message: assessment.hints[0] || 'Choose a stronger password.', assessment }
    : { valid: true, assessment };
};
