/**
 * AI Question Verification Service with Multi-Model Quota Waterfall.
 *
 * Implements strict read-only question integrity auditing.
 * The AI evaluates structural and mathematical integrity and never rewrites or alters questions.
 */

export const MODEL_WATERFALL: readonly string[] = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
];

export const SYSTEM_INSTRUCTION =
  'You are a strict academic question validation auditor. You do NOT rewrite or modify questions. ' +
  'Analyze the provided question and options for structural validity, KaTeX/LaTeX syntax errors, missing options, or broken references. ' +
  'Note: Diagrams are stored as external image assets; if hasDiagram is true or diagramPath or optionDiagrams is provided, the diagram IS attached—do NOT flag it as missing or not included. ' +
  'Only flag a missing diagram if the text explicitly refers to a figure/diagram/graph/circuit AND hasDiagram is false/absent AND no diagramPath/optionDiagrams is provided. ' +
  'Return ONLY valid JSON: { "status": "passed" | "flagged", "reason": string | null }';

export interface VerificationResult {
  questionIndex: number;
  status: 'passed' | 'flagged';
  reason: string | null;
  modelUsed: string;
  quotaExceeded?: boolean;
}

export interface VerificationOptions {
  fetchFn?: typeof fetch;
  models?: string[];
  systemInstruction?: string;
}

/**
 * Checks if LaTeX braces ({ and }) are properly balanced in a string.
 * Accurately skips escaped braces (\{ and \}).
 */
export function hasBalancedLatexBraces(text: string): boolean {
  if (!text || typeof text !== 'string') return true;
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++; // Skip escaped character (e.g. \{ or \})
      continue;
    }
    if (ch === '{') {
      count++;
    } else if (ch === '}') {
      count--;
      if (count < 0) {
        return false;
      }
    }
  }
  return count === 0;
}

/**
 * Strips markdown code fences (```json ... ```) from Gemini responses.
 */
export function cleanJsonText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\r?\n?/, '').replace(/\r?\n?```$/, '').trim();
  }
  return cleaned;
}

/**
 * Fast deterministic pre-check on questions before invoking external AI.
 * Flags empty text, missing options (< 4 options for MCQ), or broken LaTeX braces.
 * Returns null if the question passes deterministic checks, or an error reason string if flagged.
 */
export function validateQuestionDeterministic(question: any): string | null {
  if (!question || typeof question !== 'object') {
    return 'Invalid question payload: must be a non-null object';
  }

  const text = question.text ?? question.latexQuestion ?? question.question ?? question.questionText;
  if (typeof text !== 'string' || text.trim().length === 0) {
    return 'Question text is empty or missing';
  }

  if (!hasBalancedLatexBraces(text)) {
    return 'LaTeX syntax error: unclosed or mismatched brace in question text';
  }

  const rawType = question.type || question.questionType || 'SINGLE_CHOICE';
  const qType = String(rawType).toUpperCase();

  const isNumerical = qType === 'NUMERICAL' || qType === 'INTEGER' || qType === 'NUMERIC';

  if (!isNumerical) {
    const rawOptions = question.options ?? question.latexOptions;
    if (!rawOptions) {
      return 'Missing options for multiple choice question';
    }

    if (Array.isArray(rawOptions)) {
      if (rawOptions.length < 4) {
        return `Question missing options: expected at least 4 options, found ${rawOptions.length}`;
      }
      for (let i = 0; i < rawOptions.length; i++) {
        const opt = rawOptions[i];
        const optText =
          typeof opt === 'string'
            ? opt
            : opt && typeof opt === 'object'
              ? (opt.latex ?? opt.text ?? opt.value ?? '')
              : '';
        if (typeof optText !== 'string' || optText.trim().length === 0) {
          return `Option ${i + 1} is empty`;
        }
        if (!hasBalancedLatexBraces(optText)) {
          return `LaTeX syntax error: unclosed or mismatched brace in option ${i + 1}`;
        }
      }
    } else if (typeof rawOptions === 'object') {
      const keys = Object.keys(rawOptions);
      if (keys.length < 4) {
        return `Question missing options: expected at least 4 options, found ${keys.length}`;
      }
      for (const key of keys) {
        const optVal = rawOptions[key];
        const optText =
          typeof optVal === 'string'
            ? optVal
            : optVal && typeof optVal === 'object'
              ? (optVal.latex ?? optVal.text ?? optVal.value ?? '')
              : '';
        if (typeof optText !== 'string' || optText.trim().length === 0) {
          return `Option ${key} is empty`;
        }
        if (!hasBalancedLatexBraces(optText)) {
          return `LaTeX syntax error: unclosed or mismatched brace in option ${key}`;
        }
      }
    } else {
      return 'Invalid options structure: expected array or key-value object';
    }
  }

  if (typeof question.explanation === 'string' && !hasBalancedLatexBraces(question.explanation)) {
    return 'LaTeX syntax error: unclosed or mismatched brace in explanation';
  }

  return null;
}

/**
 * Executes AI verification with multi-model quota waterfall.
 * If a model returns 429 (Resource Exhausted) or fails, cascades to the next model in the waterfall.
 */
export async function verifyWithWaterfall(
  question: any,
  apiKey: string,
  options?: VerificationOptions
): Promise<{ status: 'passed' | 'flagged'; reason: string | null; modelUsed: string; quotaExceeded?: boolean }> {
  const models = options?.models || MODEL_WATERFALL;
  const fetchFn = options?.fetchFn || globalThis.fetch;
  const systemInstruction = options?.systemInstruction || SYSTEM_INSTRUCTION;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemInstruction}\n\nValidate the following question payload:\n${JSON.stringify(question, null, 2)}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.0,
            responseMimeType: 'application/json',
          },
        }),
      });
      clearTimeout(timeoutId);

      if (res.status === 429 || res.status === 503) {
        // Quota exceeded or service unavailable: waterfall to next model
        continue;
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (errText.includes('RESOURCE_EXHAUSTED') || res.status === 404) {
          continue;
        }
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        continue;
      }

      const cleaned = cleanJsonText(rawText);
      const parsed = JSON.parse(cleaned);

      const status: 'passed' | 'flagged' =
        String(parsed.status).toLowerCase() === 'passed' ? 'passed' : 'flagged';
      const reason: string | null =
        status === 'flagged' ? (parsed.reason || 'Flagged by AI validation auditor') : null;

      return {
        status,
        reason,
        modelUsed: model,
      };
    } catch {
      clearTimeout(timeoutId);
      // Network, timeout, or parsing error on this model, waterfall to next
      continue;
    }
  }

  return {
    status: 'flagged',
    reason: 'All AI models exhausted or unavailable: quota exceeded (429)',
    modelUsed: 'none',
    quotaExceeded: true,
  };
}

/**
 * Verifies a batch of questions concurrently.
 * Applies fast deterministic pre-checks, then waterfalls through Gemini models.
 */
export async function verifyQuestionBatch(
  questions: any[],
  apiKey?: string,
  options?: VerificationOptions
): Promise<VerificationResult[]> {
  if (!Array.isArray(questions)) {
    return [];
  }

  const resolvedApiKey = apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  return Promise.all(
    questions.map(async (q, i) => {
      // 1. Fast deterministic check
      const deterministicIssue = validateQuestionDeterministic(q);
      if (deterministicIssue) {
        return {
          questionIndex: i,
          status: 'flagged' as const,
          reason: deterministicIssue,
          modelUsed: 'deterministic',
          quotaExceeded: false,
        };
      }

      // 2. Resolve API key
      if (!resolvedApiKey) {
        return {
          questionIndex: i,
          status: 'flagged' as const,
          reason: 'Gemini API key is required for AI verification',
          modelUsed: 'none',
          quotaExceeded: false,
        };
      }

      // 3. AI Verification with Waterfall
      const aiResult = await verifyWithWaterfall(q, resolvedApiKey, options);
      return {
        questionIndex: i,
        status: aiResult.status,
        reason: aiResult.reason,
        modelUsed: aiResult.modelUsed,
        quotaExceeded: (aiResult as any).quotaExceeded || false,
      };
    })
  );
}
