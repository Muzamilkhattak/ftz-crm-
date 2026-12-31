import { z } from "zod";

export const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  // NextAuth
  NEXTAUTH_SECRET: z
    .string()
    .min(32, "NEXTAUTH_SECRET must be at least 32 characters"),
  NEXTAUTH_URL: z.string().url().optional().default("http://localhost:3000"),
  // File Storage (optional when using local disk uploads)
  R2_ACCOUNT_ID: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  R2_BUCKET: z.string().optional().default(""),
  // Email (optional)
  RESEND_API_KEY: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default("noreply@example.com"),
  // Seed User (optional at runtime)
  SEED_CEO_NAME: z.string().optional().default("CEO"),
  SEED_CEO_EMAIL: z.string().optional().default("ceo@example.com"),
  SEED_CEO_PASSWORD: z.string().optional().default(""),
  // AI (optional when using built-in CRM engine or mock mode)
  VAAYA_API_KEY: z.string().optional().default(""),
  VAAYA_BASE_URL: z.string().optional().default("https://vaaya.ai/api/llm/v1"),
  VAAYA_MODEL: z.string().optional().default("vaaya/free"),
  GEMINI_API_KEY: z.string().optional().default(""),
  OPENAI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().default("gpt-4o-mini"),
  USE_MOCK_AI: z
    .enum(["true", "false"])
    .optional()
    .default("true")
    .transform((val) => val === "true"),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return parsed.data;
}

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = validateEnv();
  }
  return cachedEnv;
}
