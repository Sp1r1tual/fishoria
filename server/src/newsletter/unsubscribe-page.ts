import { isUkrainian } from '../common/utils/language.util';
import { escapeHtml } from '../mail/templates/layout';

interface IUnsubscribePage {
  language: string;
  isDone: boolean;
  siteUrl: string;
}

const STYLE = `
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1424;color:#e8eef7;font:17px/1.55 Nunito,'Segoe UI',Arial,sans-serif;text-align:center}
main{box-sizing:border-box;width:min(460px,calc(100% - 24px));padding:32px;background:#131f36;border:1px solid #5a4a2c;border-radius:18px}
h1{margin:0 0 12px;font-size:26px;line-height:1.25}
p{margin:0 0 22px}
button,a{display:inline-block;padding:13px 30px;border:0;border-bottom:5px solid #1a3a1f;border-radius:12px;background:#35683f;color:#fff;font:inherit;font-weight:800;text-decoration:none;cursor:pointer}
`;

/**
 * Opening the link changes nothing by itself: mail filters open links too.
 */
export const getUnsubscribePage = ({
  language,
  isDone,
  siteUrl,
}: IUnsubscribePage): string => {
  const isUa = isUkrainian(language);
  const site = `<a href="${escapeHtml(siteUrl)}">${isUa ? 'До гри' : 'To the game'}</a>`;
  const [title, text, action] = isDone
    ? isUa
      ? [
          'Ви відписалися',
          'Новини більше не надходитимуть. Передумаєте — увімкніть їх у налаштуваннях гри.',
          site,
        ]
      : [
          'You are unsubscribed',
          'No more news by email. You can turn it on again in the settings of the game.',
          site,
        ]
    : isUa
      ? [
          'Відписатися від новин?',
          'Листи про сам акаунт, як-от зміна пароля, приходитимуть і далі.',
          '<form method="post"><button>Відписатися</button></form>',
        ]
      : [
          'Unsubscribe from news?',
          'You will still get emails about your account, such as a password change.',
          '<form method="post"><button>Unsubscribe</button></form>',
        ];

  return `<!DOCTYPE html>
<html lang="${isUa ? 'uk' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Fishoria</title>
<style>${STYLE}</style>
</head>
<body><main><h1>${title}</h1><p>${text}</p>${action}</main></body>
</html>`;
};
