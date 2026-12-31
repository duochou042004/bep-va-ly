// Quá lâu chưa có phản hồi thì coi như mất
export const NO_ANSWER_MS = 3000;

// Phản hồi 4xx có "code" là lỗi rõ ràng, còn lại đều là mất phản hồi (docs/du-lieu-api.md, mục "Mã lỗi")
export type Failure = { code: string; nextCallNumber?: string; attemptsLeft?: number; lockedUntil?: string };
export function failureOf(error: unknown, response?: Response): Failure | null {
  const failure = error as Partial<Failure> | undefined;
  return response && response.status >= 400 && response.status < 500 && typeof failure?.code === "string"
    ? (failure as Failure)
    : null;
}
