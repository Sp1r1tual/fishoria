export interface IHelpItem {
  q: string;
  a: string;
}

export interface IHelpTopic {
  title: string;
  items: IHelpItem[];
}

export interface IHelpMatch extends IHelpItem {
  topicIndex: number;
  itemIndex: number;
}

/**
 * The end of a word is dropped: Ukrainian words change it, and "щука" must
 * find «Щуку» as well. Short words like "як" say nothing, unless there is
 * nothing else yet.
 */
const getStems = (text: string) => {
  const words = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}'’]+/u)
    .filter(Boolean);
  const meaningful = words.filter((word) => word.length > 2);

  return (meaningful.length > 0 ? meaningful : words).map((word) =>
    word.length > 3 ? word.slice(0, -1) : word,
  );
};

/**
 * The questions that have the most words of the text: a whole phrase need not
 * be there word for word. Those that ask it themselves come first.
 */
export function searchHelp(topics: IHelpTopic[], text: string): IHelpMatch[] {
  const stems = getStems(text);
  const count = (where: string) => {
    const lower = where.toLowerCase();
    return stems.filter((stem) => lower.includes(stem)).length;
  };

  const found = topics
    .flatMap(({ items }, topicIndex) =>
      items.map((item, itemIndex) => ({
        match: { ...item, topicIndex, itemIndex },
        words: count(`${item.q} ${item.a}`),
        inQuestion: count(item.q),
      })),
    )
    .filter(({ words }) => words > 0);
  const most = Math.max(...found.map(({ words }) => words));

  return found
    .filter(({ words }) => words === most)
    .sort((a, b) => b.inQuestion - a.inQuestion)
    .map(({ match }) => match);
}
