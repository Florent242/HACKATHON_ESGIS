export interface JwtPayload {
  sub: number;
  email: string;
  username: string;
  role: 'admin' | 'organizer' | 'participant' | 'judge';
  type: 'access';
  iat?: number;
  exp?: number;
}
