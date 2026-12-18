import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

export function emailAddress(value: FormDataEntryValue | null) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function registrationBuckets(requestHeaders: Headers, trustedHeader: string | undefined, email: string, secret: string) {
  const supplied = trustedHeader && requestHeaders.get(trustedHeader)?.trim();
  const address = supplied && isIP(supplied) ? supplied.toLowerCase() : 'shared';
  const hash = (value: string) => createHmac('sha256', secret).update(value).digest('hex');
  return { p_ip: hash(`ip:${address}`), p_email: hash(`email:${email}`) };
}
