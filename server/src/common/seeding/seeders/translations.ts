type LocalizedText = { en: string; uk: string };

export const toTranslations = ({
  title,
  description,
}: {
  title: LocalizedText;
  description: LocalizedText;
}) =>
  (['en', 'uk'] as const).map((language) => ({
    language,
    title: title[language],
    description: description[language],
  }));
