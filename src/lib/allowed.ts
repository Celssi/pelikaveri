const DEFAULT_EMAILS = [
  'lauri.mukkala.fi@gmail.com',
  'henna.ahlqvist@gmail.com',
];

export function allowedEmails(): string[] {
  const raw = process.env.NEXT_PUBLIC_ALLOWED_EMAILS;
  const parsed = raw
    ? raw
        .split(',')
        .map(email => email.trim().toLowerCase())
        .filter(Boolean)
    : [];
  return parsed.length > 0 ? parsed : DEFAULT_EMAILS;
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return allowedEmails().includes(email.trim().toLowerCase());
}
