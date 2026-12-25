import type z from 'zod';
import type {
    businessIdSchema,
    addBusinessAdminSchema,
    businessMemberListQuerySchema,
    updateAdminMembershipSchema,
    updateBusinessSchema,
} from './business.validation';

export type TBusinessId = z.infer<typeof businessIdSchema>;
export type TUpdateBusinessPayload = z.infer<typeof updateBusinessSchema>;
export type TAddBusinessAdminPayload = z.infer<typeof addBusinessAdminSchema>;
export type TBusinessMemberListQuery = z.infer<typeof businessMemberListQuerySchema>;
export type TUpdateAdminMembershipPayload = z.infer<typeof updateAdminMembershipSchema>;
