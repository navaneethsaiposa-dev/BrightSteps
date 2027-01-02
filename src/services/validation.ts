/** Input checks shared by registration, sign-in and password reset. */

export interface PasswordRule {
  id: string;
  label: string;
  passed: boolean;
}

export interface PasswordCheck {
  rules: PasswordRule[];
  ok: boolean;
  /** 0 (empty) to 4 (strong) */
  score: number;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
}

const COMMON_PASSWORD_WORDS = [
  'password',
  'passw0rd',
  'qwerty',
  'letmein',
  'iloveyou',
  'welcome',
  'brightsteps',
  'abc123',
  'admin123',
  '123456',
  '111111',
];

export function checkPassword(
  password: string,
  personal: { name?: string; email?: string } = {}
): PasswordCheck {
  const lower = password.toLowerCase();
  const unleeted = lower.replace(/@/g, 'a').replace(/\$/g, 's').replace(/0/g, 'o');
  const personalWords = [
    ...(personal.name || '').toLowerCase().split(/\s+/),
    (personal.email || '').toLowerCase().split('@')[0],
  ].filter((w) => w.length >= 3);

  const rules: PasswordRule[] = [
    { id: 'length', label: 'At least 8 characters', passed: password.length >= 8 },
    { id: 'upper', label: 'One capital letter (A–Z)', passed: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One small letter (a–z)', passed: /[a-z]/.test(password) },
    { id: 'number', label: 'One number (0–9)', passed: /\d/.test(password) },
    { id: 'symbol', label: 'One symbol (like ! @ # ?)', passed: /[^A-Za-z0-9\s]/.test(password) },
    {
      id: 'personal',
      label: 'Does not contain your name or email',
      passed: password.length > 0 && !personalWords.some((w) => lower.includes(w)),
    },
    {
      id: 'common',
      label: 'Not a common password',
      passed:
        password.length > 0 &&
        !COMMON_PASSWORD_WORDS.some((w) => lower.includes(w) || unleeted.includes(w)),
    },
  ];

  const ok = rules.every((r) => r.passed);
  const passedCount = rules.filter((r) => r.passed).length;
  let score = 0;
  if (password) score = passedCount <= 4 ? 1 : 2;
  if (ok) score = password.length >= 12 ? 4 : 3;
  const labels: PasswordCheck['label'][] = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return { rules, ok, score, label: labels[score] };
}

const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  'dispostable.com',
  'fakeinbox.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.com',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailnesia.com',
  'moakt.com',
  'mohmal.com',
  'sharklasers.com',
  'temp-mail.org',
  'tempmail.com',
  'tempmailo.com',
  'throwawaymail.com',
  'trashmail.com',
  'yopmail.com',
]);

const DOMAIN_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.in': 'gmail.com',
  'gnail.com': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Returns an error message, or null when the address looks usable. */
export function validateEmailFormat(rawEmail: string): string | null {
  const email = normalizeEmail(rawEmail);
  if (!email) return 'Please enter an email address.';
  const valid =
    email.length <= 254 &&
    /^[a-z0-9._%+-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(email) &&
    !email.includes('..') &&
    !email.startsWith('.') &&
    !email.includes('.@');
  if (!valid) return 'That does not look like an email address. Example: name@gmail.com';
  const domain = email.split('@')[1];
  if (DOMAIN_TYPOS[domain]) return `Did you mean ${email.split('@')[0]}@${DOMAIN_TYPOS[domain]}?`;
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return 'Temporary email addresses are not allowed. Please use your real email.';
  }
  return null;
}

/**
 * Asks public DNS whether the domain can receive mail. Only the domain is sent,
 * never the full address. If DNS cannot be reached we let the address through,
 * because the emailed code is the check that really proves ownership.
 */
export async function checkEmailDomain(rawEmail: string): Promise<string | null> {
  const domain = normalizeEmail(rawEmail).split('@')[1];
  const query = `name=${encodeURIComponent(domain)}&type=MX`;
  const body =
    (await askDns(`https://dns.google/resolve?${query}`)) ||
    (await askDns(`https://cloudflare-dns.com/dns-query?${query}`));
  if (!body) return null;
  const mailServers = (body.Answer || []).filter((a) => a.type === 15 && !/^0 \.?$/.test(a.data));
  if (body.Status === 3 || (body.Status === 0 && mailServers.length === 0)) {
    return `"${domain}" cannot receive email. Please check the address.`;
  }
  return null;
}

interface DnsReply {
  Status: number;
  Answer?: Array<{ type: number; data: string }>;
}

async function askDns(url: string): Promise<DnsReply | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'application/dns-json' },
    });
    return res.ok ? ((await res.json()) as DnsReply) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function validateEmail(email: string): Promise<string | null> {
  return validateEmailFormat(email) || (await checkEmailDomain(email));
}

/** Accepts Indian 10-digit mobiles or any number in +countrycode form. */
export function normalizePhone(raw: string): string | null {
  const compact = raw.replace(/[\s().-]/g, '');
  const indian = compact.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  if (indian) return `+91${indian[1]}`;
  if (compact.startsWith('+91')) return null;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}
