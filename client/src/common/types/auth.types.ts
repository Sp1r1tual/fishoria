export type UserRole = 'PLAYER' | 'MODERATOR';

export interface IUser {
  id: string;
  email: string;
  username: string;
  avatar: string | null;
  role: UserRole;
  isActivated: boolean;
  language: string;
  googleId?: string | null;
  createdAt: string;
}

export interface ILoginResponse {
  user: IUser;
  success: boolean;
}

export interface ILoginData {
  email: string;
  password: string;
}

export interface IRegisterData extends ILoginData {
  username: string;
  language: string;
}

/** What the sign-in card of the landing shows. */
export type AuthModeType =
  | 'selection'
  | 'login'
  | 'register'
  | 'forgot'
  | 'mailSent';
