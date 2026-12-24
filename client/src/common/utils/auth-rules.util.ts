/** The limits of the server (see its DTOs). */
export const USERNAME_LENGTH = { min: 3, max: 20 };
export const PASSWORD_LENGTH = { min: 8, max: 72 };

/** The pattern of the server too: what passes here is not refused there. */
const EMAIL =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

const required = (value = '') => value.trim() !== '';

const lengthOf = ({ min, max }: { min: number; max: number }) => ({
  minLength: (value = '') => value.length >= min,
  maxLength: (value = '') => value.length <= max,
});

const trim = (value = '') => value.trim();

/*
 * Rules for react-hook-form. A failed check gives the error its name, and the
 * field shows the text `validation.<name>` in the language of the moment.
 */

export const requiredRules = { validate: { required } };

export const usernameRules = {
  setValueAs: trim,
  validate: { required, ...lengthOf(USERNAME_LENGTH) },
};

export const emailRules = {
  setValueAs: trim,
  validate: { required, emailFormat: (value = '') => EMAIL.test(value) },
};

export const passwordRules = {
  validate: { required, ...lengthOf(PASSWORD_LENGTH) },
};

/** For the second password field; `getPassword` reads the first one. */
export const repeatRules = (getPassword: () => string) => ({
  validate: {
    required,
    mismatch: (value = '') => value === getPassword(),
  },
});
