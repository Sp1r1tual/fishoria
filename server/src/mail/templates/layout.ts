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
  /** For links that must also work when the button does not. */
  showsLink?: boolean;
  notes?: string[];
}

export interface ILetterFrame {
  siteUrl: string;
  language: string;
  /** Letters sent by consent must offer a way out. */
  unsubscribeUrl?: string;
}

const COLORS = {
  page: '#0b1424',
  card: '#131f36',
  inset: '#0c1629',
  border: '#5a4a2c',
  line: '#26344f',
  text: '#e8eef7',
  muted: '#a3b1c6',
  accent: '#fbbf24',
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
  `<tr><td align="center" style="padding:${padding};font-family:${FONT};">${content}</td></tr>`;

const paragraph = (text: string) =>
  row(
    `<p style="margin:0;font-size:17px;line-height:1.55;color:${COLORS.text};">${escapeHtml(text)}</p>`,
    '0 36px 16px',
  );

const note = (text: string) =>
  row(
    `<p style="margin:0;font-size:14px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(text)}</p>`,
    '0 36px 12px',
  );

const detailsBox = (details: NonNullable<ILetterContent['details']>) =>
  row(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td align="left" bgcolor="${COLORS.inset}" style="padding:16px 20px 6px;background-color:${COLORS.inset};border:1px solid ${COLORS.line};border-left:4px solid ${COLORS.accent};border-radius:10px;font-family:${FONT};">
        ${details
          .map(
            ({ label, value }) =>
              `<p style="margin:0 0 10px;font-size:16px;line-height:1.5;color:${COLORS.text};word-break:break-word;"><span style="font-size:13px;color:${COLORS.accent};">${escapeHtml(label)}</span><br>${escapeHtml(value)}</p>`,
          )
          .join('')}
      </td></tr></table>`,
    '4px 36px 20px',
  );

// Outlook ignores the padding of a link, so there the cell has its own.
const button = ({ label, link }: NonNullable<ILetterContent['button']>) =>
  row(
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td align="center" bgcolor="${COLORS.button}" style="background-color:${COLORS.button};border-bottom:5px solid ${COLORS.buttonEdge};border-radius:12px;mso-padding-alt:15px 36px;">
        <a href="${escapeHtml(link)}" style="display:inline-block;padding:15px 36px;font-family:${FONT};font-size:18px;line-height:1.2;font-weight:800;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a>
      </td></tr></table>`,
    '8px 36px 24px',
  );

const plainLink = (label: string, link: string) =>
  row(
    `<p style="margin:0;font-size:13px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(label)}<br><a href="${escapeHtml(link)}" style="color:#7fd3f0;word-break:break-all;">${escapeHtml(link)}</a></p>`,
    '0 36px 16px',
  );

/**
 * Mail programs know little CSS: the page is made of tables with inline
 * styles, and every colour is a plain one. The texts are plain text and are
 * escaped here.
 */
export const renderLetter = (
  content: ILetterContent,
  { siteUrl, language, unsubscribeUrl }: ILetterFrame,
): ILetter => {
  const isUa = isUkrainian(language);
  const site = siteUrl.replace(/\/+$/, '');
  const { subject, preview, title, paragraphs, details, notes = [] } = content;

  const linkLabel = isUa
    ? 'Кнопка не працює? Відкрийте це посилання:'
    : 'Button not working? Open this link:';
  const rights = `© ${new Date().getFullYear()} Fishoria. ${
    isUa ? 'Усі права захищено.' : 'All rights reserved.'
  }`;

  const consent = isUa
    ? 'Ви отримали цей лист, бо погодилися на новини Fishoria.'
    : 'You get this email because you agreed to Fishoria news.';
  const unsubscribe = isUa ? 'Відписатися' : 'Unsubscribe';
  const wayOut = unsubscribeUrl
    ? `${consent} <a href="${escapeHtml(unsubscribeUrl)}" style="color:#7fd3f0;">${unsubscribe}</a><br>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="${isUa ? 'uk' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}" style="background-color:${COLORS.page};">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.card}" style="max-width:600px;background-color:${COLORS.card};border:1px solid ${COLORS.border};border-radius:18px;overflow:hidden;">
<tr><td align="center" style="padding:0;font-family:${FONT};font-size:40px;font-weight:900;color:#b9efff;">
<a href="${escapeHtml(site)}" style="color:#b9efff;text-decoration:none;"><img src="${escapeHtml(site)}/images/mail_header.jpg" width="600" alt="Fishoria" style="display:block;width:100%;height:auto;border:0;"></a>
</td></tr>
${row(`<h1 style="margin:0;font-size:26px;line-height:1.25;font-weight:900;color:#ffffff;">${escapeHtml(title)}</h1>`, '16px 36px 16px')}
${paragraphs.map(paragraph).join('\n')}
${details?.length ? detailsBox(details) : ''}
${content.button ? button(content.button) : ''}
${notes.map(note).join('\n')}
${content.button && content.showsLink ? plainLink(linkLabel, content.button.link) : ''}
<tr><td align="center" bgcolor="${COLORS.inset}" style="padding:18px 36px;background-color:${COLORS.inset};border-top:1px solid ${COLORS.line};font-family:${FONT};font-size:13px;line-height:1.5;color:${COLORS.muted};">${wayOut}${rights}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;

  const text = [
    title,
    ...paragraphs,
    ...(details ?? []).map(({ label, value }) => `${label}: ${value}`),
    ...(content.button
      ? [`${content.button.label}:\n${content.button.link}`]
      : []),
    ...notes,
    `--\n${rights}`,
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
