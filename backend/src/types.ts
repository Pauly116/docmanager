export type Role = 'admin' | 'member';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  companyId: number;
  companyName: string;
}

export interface Plan {
  id: number;
  code: string;
  name: string;
  monthlyDocumentLimit: number | null; // null = ilimitado
  storageLimitBytes: number | null; // bytes; null = ilimitado
  userLimit: number | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
