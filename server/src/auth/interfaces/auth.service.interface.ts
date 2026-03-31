export const AUTH_SERVICE = Symbol('AUTH_SERVICE');

export interface IAuthService {
  validateUser(username: string, password: string): Promise<{ login: string; role: string } | null>;
  login(user: { login: string; role: string }): Promise<{ access_token: string }>;
}
