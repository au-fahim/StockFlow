import type { BranchName } from '@/types/business.type';

export type DeliveryAreaType = 'ALL' | 'REGION' | 'CITY' | 'POSTAL_CODE';

export interface DeliveryPolicy {
  id: string;
  branchId: string | null;
  name: string;
  areaType: DeliveryAreaType;
  areaValue: string | null;
  fee: string;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  branch?: BranchName | null;
}
