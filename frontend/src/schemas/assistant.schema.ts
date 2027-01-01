import { z } from 'zod';
import { requiredText } from './shared';

export const MAX_MESSAGE = 500;

export const chatMessageSchema = z.object({ message: requiredText(1, MAX_MESSAGE, 'Type a question first.') });
