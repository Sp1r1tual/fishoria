import type { AdminApi } from './admin-api.script';
import { getAdminPage } from './admin-page';

interface IAdminLogin {
  isPlayer: boolean;
  /** The access token has run out, but the session may still be alive. */
  canRefresh: boolean;
}

const LoginScript = ({ request, refresh, run, getById }: AdminApi) => {
  const form = getById<HTMLFormElement>('login');
  const NOT_MODERATOR = 'Цей акаунт не має прав модератора.';

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(form));
    void run(form, 'login-error', async () => {
      const { user } = await request<{ user: { role: string } }>(
        '/auth/login',
        { email, password },
      );
      if (user.role !== 'MODERATOR') throw new Error(NOT_MODERATOR);
      location.reload();
    });
  });

  if (form.dataset.refresh === 'true') {
    void run(form, 'login-error', async () => {
      const role = await refresh();
      if (role === 'MODERATOR') location.reload();
      else if (role) throw new Error(NOT_MODERATOR);
    });
  }
};

export const getAdminLoginTemplate = ({ isPlayer, canRefresh }: IAdminLogin) =>
  getAdminPage({
    title: 'Fishoria: вхід для модератора',
    script: LoginScript,
    body: `<main class="login">
<div class="card">
<h1>Fishoria: керування грою</h1>
${isPlayer ? '<p>Ви ввійшли як гравець. Щоб потрапити сюди, увійдіть як модератор.</p>' : ''}
<form id="login" data-refresh="${canRefresh}">
<label>Пошта<input type="email" name="email" autocomplete="username" required></label>
<label>Пароль<input type="password" name="password" autocomplete="current-password" required></label>
<p id="login-error" class="error" role="alert"></p>
<button class="green">Увійти</button>
</form>
</div>
</main>`,
  });
