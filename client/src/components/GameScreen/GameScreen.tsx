import { useEffect } from 'react';

import { useIsPortrait } from '@/hooks/ui/useIsPortrait';

import { MainMenu } from '@/components/MainMenu/MainMenu';
import { LakeSelect } from '@/components/LakeSelect/LakeSelect';
import { GameCanvas } from '@/components/GameCanvas/GameCanvas';
import { Inventory } from '@/components/Inventory/Inventory';
import { Gear } from '@/components/Gear/Gear';
import { Modal } from '@/components/UI/modals/Modal/Modal';
import { PortraitOverlay } from '@/components/GameCanvas/PortraitOverlay';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { navigateTo, selectIsAtLake } from '@/store/slices/uiSlice';

import { holdBack } from '@/common/utils/back-guard.util';

export function GameScreen() {
  const dispatch = useAppDispatch();
  const screen = useAppSelector((s) => s.ui.screen);
  const isPortrait = useIsPortrait();

  const isGameActive = useAppSelector(selectIsAtLake);

  const isMenu = screen === 'mainMenu';
  useEffect(() => (isMenu ? undefined : holdBack()), [isMenu]);

  return (
    <>
      {isGameActive && isPortrait && <PortraitOverlay />}

      {screen === 'mainMenu' && <MainMenu />}
      {screen === 'lakeSelect' && <LakeSelect />}
      {isGameActive && <GameCanvas />}

      <Modal
        isOpen={screen === 'inventory'}
        onClose={() => dispatch(navigateTo('game'))}
        maxWidth="800px"
        disableScroll
      >
        <Inventory isModal />
      </Modal>

      <Modal
        isOpen={screen === 'gear'}
        onClose={() => dispatch(navigateTo('game'))}
        maxWidth="1100px"
        disableScroll
      >
        <Gear onClose={() => dispatch(navigateTo('game'))} />
      </Modal>
    </>
  );
}
