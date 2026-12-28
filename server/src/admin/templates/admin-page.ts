import { createAdminApi, type AdminApi } from './admin-api.script';
import { ADMIN_STYLE } from './admin-style';

interface IAdminPage {
  title: string;
  body: string;
  /** Runs in the browser: the function must not use anything outside it. */
  script: (api: AdminApi) => void;
}

export const getAdminPage = ({ title, body, script }: IAdminPage): string =>
  `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="icon" type="image/x-icon" href="/favicon/favicon.ico">
<style>${ADMIN_STYLE}</style>
</head>
<body>
${body}
<script>(${script.toString()})((${createAdminApi.toString()})());</script>
</body>
</html>`;
