/** Formspree sends the form to our email, so no address is public and the site stays static. */
export const FORM_ACTION = 'https://formspree.io/f/mrgodzqw';

export const REQUESTS = { city: 'Request a city', correction: 'Correct a track, club or session', club: 'Add a club or update its information', other: 'Something else' } as const;
export type Request = keyof typeof REQUESTS;

/** Link to the contact form with some fields filled in. */
export function contactLink(base: string, request: Request, fields: { city?: string; name?: string; id?: string; new_city?: string } = {}): string {
  return `${base}/contact/?${new URLSearchParams({ request, ...fields })}`;
}
