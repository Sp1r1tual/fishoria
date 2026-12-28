import type { AdminService } from '../admin.service';
import type { IClosureStatus } from '../../closure/closure.service';
import type { AdminApi } from './admin-api.script';

type Player = Omit<
  Awaited<ReturnType<AdminService['findPlayers']>>['players'][number],
  'createdAt' | 'profile' | 'ban'
> & {
  createdAt: string;
  profile: { level: number; money: number; lastLoginAt: string | null } | null;
  ban: { reason: string; expiresAt: string | null } | null;
};

interface IClosureAnswer {
  closure: IClosureStatus | null;
}

/** Goes to the browser as text: it must not use anything outside itself. */
export const AdminDashboardScript = ({ request, run, getById }: AdminApi) => {
  const STATE_EVERY_MS = 30_000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  const formatDate = (value: string | number) =>
    new Date(value).toLocaleString('uk', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  const formatDay = (value: string) =>
    new Date(value).toLocaleDateString('uk', { dateStyle: 'medium' });

  /** The names come from players: only as text, never as HTML. */
  const create = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text = '',
    className = '',
  ) => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  };

  // --- Sections

  const sections = [...document.querySelectorAll('section')];
  const onOpen: Record<string, () => void> = {};

  const showSection = () => {
    const id = location.hash.slice(1);
    const current = sections.find((s) => s.id === id) ?? sections[0];
    sections.forEach((section) => (section.hidden = section !== current));
    document.querySelectorAll('nav a').forEach((link) => {
      if (link.getAttribute('href') === `#${current.id}`) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    scrollTo(0, 0);
    onOpen[current.id]?.();
  };

  // --- Dialogs

  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog
      .querySelector('[data-close]')
      ?.addEventListener('click', () => dialog.close());
  });

  const askDialog = getById<HTMLDialogElement>('ask-dialog');
  const askForm = getById<HTMLFormElement>('ask-form');
  let onAgree: () => Promise<void> = () => Promise.resolve();

  const ask = (
    { title, text, action }: { title: string; text: string; action: string },
    task: () => Promise<void>,
    isDangerous: boolean,
  ) => {
    getById('ask-title').textContent = title;
    getById('ask-text').textContent = text;
    getById('ask-error').textContent = '';
    const submit = getById('ask-submit');
    submit.textContent = action;
    submit.className = isDangerous ? 'red' : 'green';
    onAgree = task;
    askDialog.showModal();
  };

  askForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void run(askForm, 'ask-error', async () => {
      await onAgree();
      askDialog.close();
    });
  });

  // --- Technical works

  const closureForm = getById<HTMLFormElement>('closure-form');
  const fields = closureForm.elements as unknown as {
    startsInMinutes: HTMLSelectElement;
    lastsMinutes: HTMLSelectElement;
    messageUk: HTMLTextAreaElement;
    messageEn: HTMLTextAreaElement;
  };
  let closure: IClosureStatus | null = null;
  let isFilled = false;

  const showClosure = (next: IClosureStatus | null) => {
    closure = next;
    const state = !next ? 'open' : next.isClosed ? 'closed' : 'planned';

    const badge = getById('state');
    badge.dataset.state = state;
    badge.textContent = {
      open: 'Гра відкрита',
      planned: 'Гра скоро закриється',
      closed: 'Гру закрито',
    }[state];

    const promise = next?.endsAt
      ? ` Гравцям обіцяно відкрити: ${formatDate(next.endsAt)}.`
      : ' Час завершення гравцям не вказано.';
    getById('closure-text').textContent = !next
      ? 'Гра відкрита, роботи не заплановані.'
      : next.isClosed
        ? `Гру закрито: ${formatDate(next.startsAt)}.${promise}`
        : `Гра закриється: ${formatDate(next.startsAt)}, через ${Math.ceil(next.closesInMs / 60_000)} хв.${promise}`;

    getById('closure-end').hidden = !next;
    getById('open-game').textContent = next?.isClosed
      ? 'Відкрити гру'
      : 'Скасувати закриття';
    const submit = getById('closure-submit');
    submit.textContent = next ? 'Зберегти зміни' : 'Закрити гру';
    submit.className = next ? '' : 'red';
    getById('starts-field').hidden = !!next?.isClosed;
    closureForm.hidden = false;

    // The first option leaves the time as it is: there must be one.
    [fields.startsInMinutes, fields.lastsMinutes].forEach((select) => {
      const [keep] = select.options;
      keep.hidden = keep.disabled = !next;
      if (!next && !select.value) select.value = '0';
      if (next && !isFilled) select.value = '';
    });

    // Only once: the page asks again and again while the text is being typed.
    if (next && !isFilled) {
      fields.messageUk.value = next.messageUk;
      fields.messageEn.value = next.messageEn;
    }
    isFilled = true;
  };

  const loadClosure = () =>
    request<IClosureAnswer>('/closure')
      .then((answer) => showClosure(answer.closure))
      .catch((error: Error) => {
        getById('state').dataset.state = '';
        getById('state').textContent = 'Стан гри невідомий';
        getById('closure-text').textContent = error.message;
      });

  const saveClosure = async () => {
    const { startsInMinutes, lastsMinutes, messageUk, messageEn } = fields;
    const answer = await request<IClosureAnswer>('/admin/closure', {
      ...(startsInMinutes.value && {
        startsInMinutes: Number(startsInMinutes.value),
      }),
      ...(lastsMinutes.value && { lastsMinutes: Number(lastsMinutes.value) }),
      messageUk: messageUk.value,
      messageEn: messageEn.value,
    });
    showClosure(answer.closure);
    startsInMinutes.value = lastsMinutes.value = '';
  };

  closureForm.addEventListener('submit', (event) => {
    event.preventDefault();
    getById('closure-error').textContent = '';
    if (closure?.isClosed || fields.startsInMinutes.value !== '0') {
      void run(closureForm, 'closure-error', saveClosure);
      return;
    }
    ask(
      {
        title: 'Закрити гру зараз?',
        text: 'Усіх гравців буде виведено на сторінку техробіт. Хто саме веде рибу, втратить її.',
        action: 'Закрити гру',
      },
      saveClosure,
      true,
    );
  });

  getById('open-game').addEventListener('click', () => {
    void run(getById('closure-end'), 'open-error', async () => {
      await request<IClosureAnswer>('/admin/closure/end', {});
      closureForm.reset();
      showClosure(null);
    });
  });

  // --- Players

  const searchForm = getById<HTMLFormElement>('search');
  const banDialog = getById<HTMLDialogElement>('ban-dialog');
  const banForm = getById<HTMLFormElement>('ban-form');
  let banned: Player | null = null;

  const getName = (player: Player) => player.username || player.email;

  const renderPlayer = (player: Player) => {
    const { id, email, profile, ban } = player;
    const item = create('li');
    const about = create('div');

    const title = create('p');
    title.append(create('strong', player.username || 'Без імені'));
    if (player.role === 'MODERATOR') {
      title.append(create('span', 'модератор', 'tag'));
    }
    if (!player.isActivated) {
      title.append(create('span', 'не активований', 'tag'));
    }
    if (ban) title.append(create('span', 'заблокований', 'tag bad'));

    const contacts = create('p', `${email} · `);
    const copy = create('button', 'Копіювати ID', 'plain');
    copy.type = 'button';
    copy.title = id;
    copy.addEventListener('click', () => {
      navigator.clipboard.writeText(id).then(
        () => (copy.textContent = 'Скопійовано'),
        () => (copy.textContent = id),
      );
    });
    contacts.append(copy);

    const facts = [
      profile && `Рівень ${profile.level}`,
      profile && `${profile.money.toLocaleString('uk')} монет`,
      profile?.lastLoginAt
        ? `останній вхід ${formatDay(profile.lastLoginAt)}`
        : 'у грі ще не було',
      `реєстрація ${formatDay(player.createdAt)}`,
    ];
    about.append(
      title,
      contacts,
      create('p', facts.filter(Boolean).join(' · '), 'muted'),
    );
    if (ban) {
      const term = ban.expiresAt
        ? `до ${formatDate(ban.expiresAt)}`
        : 'назавжди';
      about.append(create('p', `Заблоковано ${term}: ${ban.reason}`));
    }

    const action = create('button', ban ? 'Розблокувати' : 'Заблокувати');
    action.type = 'button';
    action.addEventListener('click', () =>
      ban ? askUnban(player) : openBan(player),
    );
    item.append(about, action);
    return item;
  };

  const loadPlayers = async () => {
    const data = new FormData(searchForm);
    const params = new URLSearchParams({
      query: String(data.get('query')),
      banned: String(data.has('banned')),
    });
    const { limit, players } = await request<{
      limit: number;
      players: Player[];
    }>(`/admin/api/players?${params}`);
    getById('player-list').replaceChildren(...players.map(renderPlayer));
    getById('search-note').textContent =
      players.length === 0
        ? 'Нікого не знайдено.'
        : players.length < limit
          ? `Знайдено: ${players.length}. Спершу найновіші.`
          : `Показано ${limit} найновіших. Щоб знайти інших, уточніть пошук.`;
  };

  const search = () => run(searchForm, 'search-error', loadPlayers);

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void search();
  });
  searchForm.addEventListener('change', (event) => {
    if ((event.target as HTMLInputElement).name === 'banned') void search();
  });

  const openBan = (player: Player) => {
    banned = player;
    banForm.reset();
    getById('ban-title').textContent = `Заблокувати: ${getName(player)}`;
    getById('ban-error').textContent = '';
    banDialog.showModal();
  };

  banForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const { reason, days } = Object.fromEntries(new FormData(banForm));
    void run(banForm, 'ban-error', async () => {
      await request('/admin/ban', {
        userId: banned?.id,
        reason,
        ...(days && {
          expiresAt: new Date(Date.now() + Number(days) * DAY_MS).toISOString(),
        }),
      });
      banDialog.close();
      void search();
    });
  });

  const askUnban = (player: Player) =>
    ask(
      {
        title: `Розблокувати: ${getName(player)}?`,
        text: 'Гравець знову зможе ввійти. Ми надішлемо про це лист.',
        action: 'Розблокувати',
      },
      async () => {
        await request('/admin/unban', { userId: player.id });
        void search();
      },
      false,
    );

  let hasSearched = false;
  onOpen.players = () => {
    if (hasSearched) return;
    hasSearched = true;
    void search();
  };

  // --- Documents

  getById('doc-list').addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    const filename = button?.dataset.doc;
    if (!filename) return;

    document
      .querySelector('#doc-list [aria-current]')
      ?.removeAttribute('aria-current');
    button.setAttribute('aria-current', 'true');

    const page = getById('doc');
    request<{ html: string }>(
      `/admin/api/docs-content/${encodeURIComponent(filename)}`,
    )
      .then(({ html }) => (page.innerHTML = html))
      .catch((error: Error) => (page.textContent = error.message));
  });

  addEventListener('hashchange', showSection);
  showSection();
  void loadClosure();
  setInterval(() => void loadClosure(), STATE_EVERY_MS);
};
