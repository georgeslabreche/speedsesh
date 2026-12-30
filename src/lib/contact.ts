/** Public address for corrections. */
export const CONTACT_EMAIL = 'contact@example.com';

/** Email link with the subject and the first lines filled in. */
export function correctionLink(subject: string, lines: string[] = []): string {
  const body = [...lines, 'What is not correct:', ''].join('\n');
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Correction: ${subject}`)}&body=${encodeURIComponent(body)}`;
}
