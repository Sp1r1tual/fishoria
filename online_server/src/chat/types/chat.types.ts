type UserRole = 'PLAYER' | 'MODERATOR';

type EChatMessageType = 'chat' | 'system';

type EFishingMethod = 'float' | 'spinning' | 'feeder';

export interface IChatUser {
  id: string;
  username: string;
  avatar: string | null;
  role: UserRole;
  level: number;
}

export interface IChatMessage {
  id: string;
  type: EChatMessageType;
  user: string;
  userId: string;
  isModerator: boolean;
  text?: string;
  fishId?: string;
  fish?: string;
  weight?: string;
  lakeId?: string;
  lakeName?: string;
  method?: EFishingMethod;
  timestamp: string;
}

export interface ISendMessagePayload {
  text: string;
}

export interface ICatchEventPayload {
  fishId?: string;
  speciesName: string;
  weight: number;
  lakeId: string;
  lakeName: string;
  method: EFishingMethod;
}

export interface IChatRoomState {
  lakeId: string;
  onlineCount: number;
  users: IChatUser[];
}
