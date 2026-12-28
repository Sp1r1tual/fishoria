import type { AdminService } from '../admin.service';
import { escapeHtml } from '../../mail/templates/layout';
import { AdminDashboardScript } from './admin-dashboard.script';
import { getAdminPage } from './admin-page';

type Stats = Awaited<ReturnType<AdminService['getStats']>>;
type DocFile = ReturnType<AdminService['getDocFiles']>[number];

const formatNumber = (value: number, digits = 0) =>
  value.toLocaleString('uk', { maximumFractionDigits: digits });

const getStatTiles = (stats: Stats): string => {
  const tiles: [label: string, value: string, note?: string][] = [
    [
      'Гравці',
      formatNumber(stats.players),
      `+${formatNumber(stats.newPlayers)} за тиждень`,
    ],
    ['Заходили за тиждень', formatNumber(stats.activePlayers)],
    [
      'Спіймано риби',
      formatNumber(stats.caught),
      `${formatNumber(stats.weightKg)} кг`,
    ],
    ['Досягнення за тиждень', formatNumber(stats.newAchievements)],
    ['Підписані на новини', formatNumber(stats.subscribers)],
    ['Чекають активації', formatNumber(stats.notActivated)],
    ['Заблоковані', formatNumber(stats.bans)],
    ['Розмір бази', `${formatNumber(stats.databaseBytes / 1024 / 1024, 1)} МБ`],
  ];
  return `<dl class="stats">${tiles
    .map(
      ([label, value, note]) =>
        `<div><dt>${label}</dt><dd>${value}${note ? `<small>${note}</small>` : ''}</dd></div>`,
    )
    .join('')}</dl>`;
};

const options = (items: [value: number | '', label: string][]) =>
  items
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join('');

const OVERVIEW = (stats: Stats | null) => `<section id="overview">
<h2>Огляд</h2>
${stats ? getStatTiles(stats) : '<p class="card error">База даних не відповідає, тож статистики немає.</p>'}
<p class="muted">${stats ? `Версія ${stats.version}. ` : ''}<a href="/docs">Опис API</a></p>
</section>`;

const CLOSURE = `<section id="closure" hidden>
<h2>Технічні роботи</h2>
<div class="card">
<p id="closure-text">Дізнаємося стан гри…</p>
<div class="row" id="closure-end" style="margin-top:14px" hidden><button id="open-game" class="green">Відкрити гру</button></div>
<p id="open-error" class="error" role="alert"></p>
</div>
<form id="closure-form" class="card" hidden>
<div class="pair">
<label id="starts-field">Коли закрити
<select name="startsInMinutes">${options([
  ['', 'Як заплановано'],
  [0, 'Зараз'],
  [5, 'Через 5 хвилин'],
  [15, 'Через 15 хвилин'],
  [30, 'Через 30 хвилин'],
  [60, 'Через годину'],
])}</select><small>Якщо не зараз, гравців у грі попередимо.</small></label>
<label>Скільки триватимуть роботи
<select name="lastsMinutes">${options([
  ['', 'Залишити, як обіцяно'],
  [0, 'Не вказувати'],
  [15, '15 хвилин'],
  [30, '30 хвилин'],
  [60, '1 година'],
  [120, '2 години'],
  [240, '4 години'],
  [720, '12 годин'],
])}</select><small>Лише обіцянка гравцям: гру відкриваєте ви самі.</small></label>
</div>
<div class="pair">
<label>Повідомлення українською<textarea name="messageUk" maxlength="300" placeholder="Необов’язково. Наприклад: додаємо нову водойму."></textarea></label>
<label>Повідомлення англійською<textarea name="messageEn" maxlength="300" placeholder="Optional. For example: we are adding a new lake."></textarea></label>
</div>
<p id="closure-error" class="error" role="alert"></p>
<div class="actions"><button id="closure-submit" class="red">Закрити гру</button></div>
</form>
<p class="muted">Поки гру закрито, гравці бачать сторінку техробіт, а модератори грають як завжди. Стартова сторінка, вхід і реєстрація працюють. Відкрита гра з’явиться в гравців сама.</p>
</section>`;

const PLAYERS = `<section id="players" hidden>
<h2>Гравці</h2>
<form id="search" class="row search" role="search">
<input type="search" name="query" maxlength="100" placeholder="Ім’я, пошта або ID" aria-label="Ім’я, пошта або ID">
<label class="check"><input type="checkbox" name="banned"> Лише заблоковані</label>
<button>Знайти</button>
</form>
<p id="search-error" class="error" role="alert"></p>
<p id="search-note" class="muted" role="status"></p>
<ul id="player-list" class="players"></ul>
</section>`;

const DOCS = (docFiles: DocFile[]) => `<section id="docs" hidden>
<h2>Документація сервера</h2>
<div class="docs">
<ul id="doc-list" class="card">${docFiles
  .map(
    ({ filename, title }) =>
      `<li><button data-doc="${escapeHtml(filename)}">${escapeHtml(title)}</button></li>`,
  )
  .join('')}</ul>
<article id="doc" class="card doc"><p class="muted">Виберіть документ.</p></article>
</div>
</section>`;

const DIALOGS = `<dialog id="ban-dialog" aria-labelledby="ban-title">
<form id="ban-form">
<h2 id="ban-title"></h2>
<label>Причина<input name="reason" maxlength="200" required><small>Гравець побачить її в листі та під час входу.</small></label>
<label>На скільки
<select name="days">${options([
  ['', 'Назавжди'],
  [1, '1 день'],
  [3, '3 дні'],
  [7, '7 днів'],
  [30, '30 днів'],
])}</select></label>
<p id="ban-error" class="error" role="alert"></p>
<div class="actions"><button type="button" data-close>Скасувати</button><button class="red">Заблокувати</button></div>
</form>
</dialog>
<dialog id="ask-dialog" aria-labelledby="ask-title">
<form id="ask-form">
<h2 id="ask-title"></h2>
<p id="ask-text"></p>
<p id="ask-error" class="error" role="alert"></p>
<div class="actions"><button type="button" data-close>Скасувати</button><button id="ask-submit"></button></div>
</form>
</dialog>`;

/** Without `stats` the database does not answer. */
export const getAdminDashboardTemplate = (
  stats: Stats | null,
  docFiles: DocFile[],
) =>
  getAdminPage({
    title: 'Fishoria: керування грою',
    script: AdminDashboardScript,
    body: `<header>
<h1>Fishoria</h1>
<nav aria-label="Розділи">
<a href="#overview">Огляд</a>
<a href="#closure">Технічні роботи</a>
<a href="#players">Гравці</a>
<a href="#docs">Документація</a>
</nav>
<a id="state" class="state" href="#closure" role="status">Стан гри…</a>
</header>
<main>
${OVERVIEW(stats)}
${CLOSURE}
${PLAYERS}
${DOCS(docFiles)}
</main>
${DIALOGS}`,
  });
