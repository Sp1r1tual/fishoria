/** The form in which emails of new accounts are stored. */
export const normalizeEmail = (email: string): string =>
  email.trim().toLowerCase();
