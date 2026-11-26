export type Role = 'CUSTOMER' | 'ADMIN';

export interface User {
  id: string | number;
  name: string;
  email: string;
  role: Role;
}

/** Refresh token travels in an httpOnly cookie; only the access token is in the body. */
export interface AuthResponse {
  user: User;
  accessToken: string;
  /** Also in body for non-browser clients; the browser uses the cookie. */
  refreshToken?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest extends LoginRequest {
  name: string;
}
