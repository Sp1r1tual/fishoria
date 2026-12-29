import type { Prisma } from '@prisma/client';

import { FULL_PROFILE_INCLUDE } from '../constants/player.constants';

/** Requests of one player sent at the same time wait for each other here. */
export const lockProfile = async (
  tx: Prisma.TransactionClient,
  profileId: string,
): Promise<void> => {
  await tx.$executeRaw`SELECT 1 FROM player_profiles WHERE id = ${profileId} FOR UPDATE`;
};

export const findFullProfile = (
  client: Prisma.TransactionClient,
  profileId: string,
) =>
  client.playerProfile.findUnique({
    where: { id: profileId },
    include: FULL_PROFILE_INCLUDE,
  });

export const addConsumable = async (
  tx: Prisma.TransactionClient,
  profileId: string,
  item: { itemId: string; itemType: string; quantity: number },
): Promise<void> => {
  const { itemId, itemType, quantity } = item;
  const existing = await tx.consumableItem.findFirst({
    where: { profileId, itemId, itemType },
  });

  if (existing) {
    await tx.consumableItem.update({
      where: { id: existing.id },
      data: { quantity: { increment: quantity } },
    });
  } else {
    await tx.consumableItem.create({
      data: { profileId, itemId, itemType, quantity },
    });
  }
};
