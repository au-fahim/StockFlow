export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
  signInOptions: () => [...authKeys.all, 'sign-in-options'] as const,
};

export const businessKeys = {
  all: ['businesses'] as const,
  detail: (businessId: string | null) => [...businessKeys.all, businessId] as const,
  activeBranches: (businessId: string | null) => [...businessKeys.detail(businessId), 'branches', { status: 'ACTIVE' }] as const,
};
