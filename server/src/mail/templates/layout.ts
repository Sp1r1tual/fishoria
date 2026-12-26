import { isUkrainian } from '../../common/utils/language.util';

export interface ILetter {
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

interface ILetterContent {
  subject: string;
  /** Shown next to the subject in the list of letters. */
  preview: string;
  title: string;
  paragraphs: string[];
  details?: { label: string; value: string }[];
  button?: { label: string; link: string };
  notes?: string[];
}

export interface ILetterFrame {
  siteUrl: string;
  language: string;
  /** Letters sent by consent must offer a way out. */
  unsubscribeUrl?: string;
}

const COLORS = {
  card: '#131f36',
  border: '#26344f',
  line: '#26344f',
  text: '#e8eef7',
  muted: '#a3b1c6',
  link: '#7fd3f0',
  button: '#35683f',
  buttonEdge: '#1a3a1f',
};
const FONT = "Nunito, 'Segoe UI', Arial, sans-serif";

export const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const row = (content: string, padding: string) =>
  `<tr><td align="left" style="padding:${padding};font-family:${FONT};">${content}</td></tr>`;

const paragraph = (text: string) =>
  row(
    `<p style="margin:0;font-size:16px;line-height:1.5;color:${COLORS.text};">${escapeHtml(text)}</p>`,
    '0 28px 12px',
  );

const note = (text: string) =>
  row(
    `<p style="margin:0;font-size:14px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(text)}</p>`,
    '0 28px 10px',
  );

const detailsTable = (details: NonNullable<ILetterContent['details']>) =>
  row(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${details
  .map(({ label, value }) => {
    const cell = `padding:9px 0;border-bottom:1px solid ${COLORS.line};font-family:${FONT};font-size:15px;line-height:1.4;vertical-align:top;`;
    return `<tr><td align="left" width="42%" style="${cell}color:${COLORS.muted};">${escapeHtml(label)}</td><td align="left" style="${cell}color:${COLORS.text};font-weight:700;word-break:break-word;">${escapeHtml(value)}</td></tr>`;
  })
  .join('\n')}
</table>`,
    '0 28px 16px',
  );

// Outlook ignores the padding of a link, so there the cell has its own.
const button = ({ label, link }: NonNullable<ILetterContent['button']>) =>
  row(
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td align="center" bgcolor="${COLORS.button}" style="background-color:${COLORS.button};border-bottom:3px solid ${COLORS.buttonEdge};border-radius:10px;mso-padding-alt:12px 28px;"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 28px;font-family:${FONT};font-size:16px;line-height:1.25;font-weight:700;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a></td>
</tr></table>`,
    '8px 28px 20px',
  );

/**
 * Mail programs know little CSS: the page is made of tables with inline
 * styles, and every colour is a plain one. The card is dark like the game, with
 * no page colour around it: in a light mailbox that would be a dark block. The
 * texts are plain text and are escaped here.
 */
export const renderLetter = (
  content: ILetterContent,
  { siteUrl, language, unsubscribeUrl }: ILetterFrame,
): ILetter => {
  const isUa = isUkrainian(language);
  const site = escapeHtml(siteUrl.replace(/\/+$/, ''));
  const { subject, preview, title, paragraphs, details, notes = [] } = content;

  const about = isUa
    ? 'Fishoria — симулятор риболовлі у браузері'
    : 'Fishoria, a fishing simulator in your browser';
  const consent = isUa
    ? 'Ви отримали цей лист, бо погодилися на новини Fishoria.'
    : 'You get this email because you agreed to Fishoria news.';
  const unsubscribe = isUa ? 'Відписатися' : 'Unsubscribe';
  const link = `color:${COLORS.link};`;
  const wayOut = unsubscribeUrl
    ? `<br>${consent} <a href="${escapeHtml(unsubscribeUrl)}" style="${link}">${unsubscribe}</a>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="${isUa ? 'uk' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" style="padding:16px 8px;">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.card}" style="max-width:560px;background-color:${COLORS.card};border:1px solid ${COLORS.border};border-radius:14px;overflow:hidden;">
<tr><td align="center" style="padding:0;font-family:${FONT};font-size:28px;line-height:1.6;font-weight:900;color:${COLORS.link};"><a href="${site}" style="${link}text-decoration:none;"><img src="${site}/images/mail_banner.jpg" width="560" alt="Fishoria" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>
${row(`<h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:${COLORS.text};">${escapeHtml(title)}</h1>`, '24px 28px 10px')}
${paragraphs.map(paragraph).join('\n')}
${details?.length ? detailsTable(details) : ''}
${content.button ? button(content.button) : ''}
${notes.map(note).join('\n')}
<tr><td align="left" style="padding:14px 28px 18px;border-top:1px solid ${COLORS.line};font-family:${FONT};font-size:13px;line-height:1.5;color:${COLORS.muted};"><a href="${site}" style="${link}">${about}</a>${wayOut}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;

  const text = [
    title,
    ...paragraphs,
    ...(details?.length
      ? [details.map(({ label, value }) => `${label}: ${value}`).join('\n')]
      : []),
    ...(content.button
      ? [`${content.button.label}:\n${content.button.link}`]
      : []),
    ...notes,
    `--\n${about}`,
    ...(unsubscribeUrl
      ? [`${consent}\n${unsubscribe}: ${unsubscribeUrl}`]
      : []),
  ].join('\n\n');

  // Mail programs show their own "Unsubscribe" button for these.
  const headers = unsubscribeUrl && {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };

  return { subject, html, text, ...(headers && { headers }) };
};
