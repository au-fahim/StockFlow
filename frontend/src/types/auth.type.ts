export type MembershipRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export interface Membership {
  id: string;
  businessId: string;
  role: MembershipRole;
  branchIds: string[];
}

export interface Me {
  userId: string;
  name: string;
  email: string;
  memberships: Membership[];
  /** Compatibility field returned only when the user has exactly one active membership. */
  membership: Membership | null;
}

/** `me` is null when signed out. `left` means the person signed out with the button. */
export interface Session {
  me: Me | null;
  left: boolean;
}

/** `unknown`: the server could not be asked, which is not the same as signed out. */
export type SessionStatus = 'loading' | 'in' | 'out' | 'left' | 'unknown';

export interface SignInOptions {
  google: boolean;
}

/** A device where the account is signed in. */
export interface SignedInDevice {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  current: boolean;
}
