import type { Suspension } from '@/types/member.type';

/** An ended suspension keeps the status ACTIVE, so its end time decides. */
export const isCurrentSuspension = ({ status, endsAt }: Suspension) => status === 'ACTIVE' && (!endsAt || new Date(endsAt) > new Date());
