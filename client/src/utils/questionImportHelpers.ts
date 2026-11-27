/**
 * Resolves a raw option key/index/letter (e.g. "4", "1", "D", 3) to a 0-based option index.
 */
export function resolveOptionIdx(val: any, rawOpts: any[] = []): number {
  if (typeof val === 'number' && !isNaN(val)) return val;
  const str = String(val ?? '').trim();
  if (!str) return 0;

  if (Array.isArray(rawOpts)) {
    const matchedIdx = rawOpts.findIndex(
      (o: any) => String(o?.key) === str || String(o?.id) === str
    );
    if (matchedIdx !== -1) return matchedIdx;
  }

  const maxOpts = Array.isArray(rawOpts) && rawOpts.length > 0 ? rawOpts.length : 4;
  const num = parseInt(str, 10);
  if (!isNaN(num)) {
    if (num >= 1 && num <= maxOpts) return num - 1;
    if (num >= 0 && num < maxOpts) return num;
  }

  const upper = str.toUpperCase();
  if (/^[A-Z]$/.test(upper)) {
    const letterIdx = upper.charCodeAt(0) - 65;
    if (letterIdx >= 0 && letterIdx < maxOpts) return letterIdx;
  }

  return 0;
}

/**
 * Resolves the correct answer from heterogeneous imported question payloads
 * (supporting correctAnswer, correctOptions, correctOption, and answer).
 */
export function resolveCorrectAnswer(q: any, rawOpts: any[], qType: string): any {
  const normalizedType = String(qType || 'SINGLE_CHOICE').toUpperCase();
  if (normalizedType === 'NUMERICAL' || normalizedType === 'INTEGER' || normalizedType === 'NUMERIC') {
    const rawNum =
      q.correctAnswer !== undefined && q.correctAnswer !== null && String(q.correctAnswer).trim() !== ''
        ? q.correctAnswer
        : Array.isArray(q.correctOptions) && q.correctOptions.length > 0
        ? q.correctOptions[0]
        : q.answer ?? q.correctOption;
    if (rawNum !== undefined && rawNum !== null && String(rawNum).trim() !== '') {
      const parsedNum = Number(rawNum);
      return isNaN(parsedNum) ? 0 : parsedNum;
    }
    return undefined;
  }

  if (normalizedType === 'MULTIPLE_CHOICE') {
    if (Array.isArray(q.correctAnswer)) {
      return q.correctAnswer.map((v: any) => resolveOptionIdx(v, rawOpts));
    }
    if (Array.isArray(q.correctOptions) && q.correctOptions.length > 0) {
      return q.correctOptions.map((v: any) => resolveOptionIdx(v, rawOpts));
    }
    if (typeof q.correctAnswer === 'string' && q.correctAnswer.trim() !== '') {
      return q.correctAnswer.split(',').map((s: string) => resolveOptionIdx(s, rawOpts));
    }
    return undefined;
  }

  if (typeof q.correctAnswer === 'number') {
    return q.correctAnswer;
  }
  if (Array.isArray(q.correctOptions) && q.correctOptions.length > 0) {
    return resolveOptionIdx(q.correctOptions[0], rawOpts);
  }
  if (q.correctAnswer !== undefined && q.correctAnswer !== null && String(q.correctAnswer).trim() !== '') {
    return resolveOptionIdx(q.correctAnswer, rawOpts);
  }
  if (q.correctOption !== undefined && q.correctOption !== null) {
    return resolveOptionIdx(q.correctOption, rawOpts);
  }
  if (q.answer !== undefined && q.answer !== null) {
    return resolveOptionIdx(q.answer, rawOpts);
  }
  return undefined;
}
