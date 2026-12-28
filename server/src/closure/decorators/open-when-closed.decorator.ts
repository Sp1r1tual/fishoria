import { SetMetadata } from '@nestjs/common';

export const OPEN_WHEN_CLOSED_KEY = 'openWhenClosed';

/** Works for the players during technical works too. */
export const OpenWhenClosed = () => SetMetadata(OPEN_WHEN_CLOSED_KEY, true);
