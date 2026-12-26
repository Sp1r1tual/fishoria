import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { CabinBackdrop } from '../UI/Cabin/Cabin';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { Hall } from './Hall';
import { Kitchen } from './Kitchen';
import { Workshop } from './Workshop';

import homeIcon from '@/assets/ui/home.webp';

import styles from './Base.module.css';

/** From left to right: the hall is in the middle, the player comes in there. */
const ROOMS = { workshop: Workshop, hall: Hall, kitchen: Kitchen };
type RoomType = keyof typeof ROOMS;
const ROOM_IDS = Object.keys(ROOMS) as RoomType[];

export function Base() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [room, setRoom] = useState<RoomType>('hall');
  const Room = ROOMS[room];

  return (
    <ScreenContainer
      title={t('base.title')}
      titleIcon={homeIcon}
      onBack={() => navigate('/')}
      width="lg"
      className={styles.house}
      backdrop={<CabinBackdrop />}
    >
      <CategoryTabs
        tabs={ROOM_IDS.map((id) => ({ id, label: t(`base.rooms.${id}`) }))}
        activeTab={room}
        onChange={setRoom}
      >
        <Room />
      </CategoryTabs>
    </ScreenContainer>
  );
}
