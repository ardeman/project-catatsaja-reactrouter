// Gemini uses an account has each calendar month (UTC). The numbers are also
// written in the app's texts (`plus.info` and `termsOfService.ai`).
const AI_USES_FREE = 30
const AI_USES_PLUS = 300

export const aiUsesLeft = (used: number, hasPlus: boolean) =>
  Math.max(0, (hasPlus ? AI_USES_PLUS : AI_USES_FREE) - used)
