import { describe, expect, it } from 'vitest';

import type { IChatMessage } from '@/common/types';
import reducer, {
  addChatMessage,
  setChatHistory,
  setCurrentChatLakeId,
} from '@/store/slices/onlineSlice';

const createMessage = (time: number, lakeId = 'forest_lake'): IChatMessage => ({
  id: `msg_${time}_u1`,
  type: 'chat',
  user: 'Fisher',
  userId: 'u1',
  isModerator: false,
  text: 'hi',
  lakeId,
  timestamp: new Date(time).toISOString(),
});

const createHistory = (...messages: IChatMessage[]) =>
  setChatHistory({ messages, events: [], readPointers: {} });

describe('the chat of a lake', () => {
  const joined = reducer(undefined, setCurrentChatLakeId('forest_lake'));
  const getIds = (state: typeof joined) => state.messages.map(({ id }) => id);

  it('keeps a message that comes before the history', () => {
    const [first, second] = [createMessage(1000), createMessage(2000)];
    const early = reducer(joined, addChatMessage(second));
    expect(getIds(reducer(early, createHistory(first)))).toEqual([
      first.id,
      second.id,
    ]);
  });

  it('shows a message once', () => {
    const message = createMessage(1000);
    const state = [
      createHistory(message),
      addChatMessage(message),
      createHistory(message),
    ].reduce(reducer, joined);
    expect(getIds(state)).toEqual([message.id]);
  });

  it('ignores the late history of the last lake', () => {
    const late = createHistory(createMessage(1000, 'black_sea'));
    expect(getIds(reducer(joined, late))).toEqual([]);
  });
});
