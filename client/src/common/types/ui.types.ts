export type ScreenType =
  'mainMenu' | 'lakeSelect' | 'game' | 'shop' | 'inventory' | 'gear';

export type ToastType =
  'success' | 'info' | 'error' | 'warning' | 'achievement' | 'quest';

export interface IToast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
  imageUrl?: string;
}

export type UniversalModalType =
  'default' | 'info' | 'success' | 'warning' | 'danger';

export interface IModalConfig {
  isOpen: boolean;
  title: string;
  message: string;
  points?: string[];
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: string;
  price?: number;
  refusal?: string;
}
