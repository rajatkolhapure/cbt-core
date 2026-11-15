import { z } from 'zod';

export const aiVerifyBatchSchema = z.object({
  questions: z.array(z.any()).min(1, 'At least one question is required for verification'),
  apiKey: z.string().optional(),
  apiKeyOverride: z.string().optional(),
});

export const importVerifiedSchema = z.object({
  questions: z.array(z.any()).min(1, 'At least one question is required for import'),
});

export type AiVerifyBatchInput = z.infer<typeof aiVerifyBatchSchema>;
export type ImportVerifiedInput = z.infer<typeof importVerifiedSchema>;
