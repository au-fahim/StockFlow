import type z from 'zod';
import type {
    businessIdSchema,
    addBusinessAdminSchema,
    createBusinessSchema,
    updateBusinessSchema,
} from './business.validation';

export type TBusinessId = z.infer<typeof businessIdSchema>;
export type TCreateBusinessPayload = z.infer<typeof createBusinessSchema>;
export type TUpdateBusinessPayload = z.infer<typeof updateBusinessSchema>;
export type TAddBusinessAdminPayload = z.infer<typeof addBusinessAdminSchema>;
