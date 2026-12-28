/** Goes to the browser as text: it must not use anything outside itself. */
export const createAdminApi = () => {
  const ERRORS: Record<string, string> = {
    'landing.auth.errors.userNotFound': 'Такого користувача немає.',
    'landing.auth.errors.incorrectPassword': 'Неправильний пароль.',
    'landing.auth.errors.accountBanned': 'Цей акаунт заблоковано.',
    'landing.auth.errors.googleAccount':
      'Цей акаунт входить через Google. Увійдіть у гру в цьому браузері й оновіть сторінку.',
    'landing.auth.errors.emailNotActivated': 'Пошту ще не підтверджено.',
    'auth.errors.cannotBanSelf': 'Себе заблокувати не можна.',
    'admin.errors.alreadyBanned': 'Гравця вже заблоковано.',
    'admin.errors.notBanned': 'Гравця не заблоковано.',
    'admin.errors.closureNotSaved':
      'Redis не відповідає: стан гри не змінено. Спробуйте ще раз.',
  };

  const getErrorText = (status: number, message = ''): string => {
    const [key] = message.split(':::');
    if (ERRORS[key]) return ERRORS[key];
    if (status === 401) return 'Сеанс закінчився. Оновіть сторінку й увійдіть.';
    if (status === 403) return 'На це потрібні права модератора.';
    if (status === 429) return 'Забагато запитів. Зачекайте хвилину.';
    return `Сервер відповів помилкою ${status}: ${message || 'без пояснень'}`;
  };

  const send = (path: string, body?: object) => {
    const token = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1];
    return fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        'X-XSRF-TOKEN': token ?? '',
      },
      body: body && JSON.stringify(body),
      cache: 'no-store',
    }).catch(() => {
      throw new Error('Сервер не відповідає. Перевірте інтернет.');
    });
  };

  /** The access token lives for minutes, the panel stays open for hours. */
  const refresh = async (): Promise<string | null> => {
    const response = await send('/auth/refresh', {});
    if (!response.ok) return null;
    const { user } = (await response.json()) as { user: { role: string } };
    return user.role;
  };

  /** With a body it is a POST. Throws an error with a text for the reader. */
  const request = async <T>(path: string, body?: object): Promise<T> => {
    let response = await send(path, body);
    if (
      response.status === 401 &&
      !path.startsWith('/auth/') &&
      (await refresh())
    ) {
      response = await send(path, body);
    }

    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // A page of the host instead of an answer of the server.
    }
    if (!response.ok) {
      const { message } = (data ?? {}) as { message?: string };
      throw new Error(getErrorText(response.status, message));
    }
    return data as T;
  };

  const getById = <T extends HTMLElement>(id: string) =>
    document.getElementById(id) as T;

  /** Holds the buttons while the task runs, and shows why it has failed. */
  const run = async (
    form: HTMLElement,
    errorId: string,
    task: () => Promise<void>,
  ) => {
    const buttons = [...form.querySelectorAll('button')];
    const error = getById(errorId);
    error.textContent = '';
    buttons.forEach((button) => (button.disabled = true));
    try {
      await task();
    } catch (reason) {
      error.textContent =
        reason instanceof Error ? reason.message : String(reason);
    } finally {
      buttons.forEach((button) => (button.disabled = false));
    }
  };

  return { request, refresh, run, getById };
};

export type AdminApi = ReturnType<typeof createAdminApi>;
