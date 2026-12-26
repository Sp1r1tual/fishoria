import { useTranslation } from 'react-i18next';

import { SlidingTextTabs } from '../SlidingTextTabs/SlidingTextTabs';

export type GearFilterType = 'all' | 'float' | 'feeder' | 'spinning';

const FILTERS: Record<
  'rod' | 'hook',
  readonly { id: GearFilterType; name: string }[]
> = {
  rod: [
    { id: 'all', name: 'all' },
    { id: 'float', name: 'float' },
    { id: 'spinning', name: 'spinning' },
  ],
  hook: [
    { id: 'all', name: 'all' },
    { id: 'float', name: 'float_hook' },
    { id: 'feeder', name: 'feeder' },
    { id: 'spinning', name: 'spinning_hook' },
  ],
};

interface IGearFilterProps {
  type: keyof typeof FILTERS;
  value: GearFilterType;
  onChange: (value: GearFilterType) => void;
  hasSpinning?: boolean;
}

export function GearFilter({
  type,
  value,
  onChange,
  hasSpinning = true,
}: IGearFilterProps) {
  const { t } = useTranslation();

  return (
    <SlidingTextTabs
      activeTab={value}
      onChange={(id) => onChange(id as GearFilterType)}
      tabs={FILTERS[type]
        .filter(({ id }) => hasSpinning || id !== 'spinning')
        .map(({ id, name }) => ({ id, label: t(`gear.categories.${name}`) }))}
    />
  );
}
