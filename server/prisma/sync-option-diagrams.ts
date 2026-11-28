import fs from 'node:fs';
import path from 'node:path';
import prisma from '../src/config/database';
import { copyDiagramAsset } from '../src/services/questionImport.service';

const DATA_DIR = 'c:/Users/rmk19/OneDrive/Documents/questions/data';

async function main() {
  if (!fs.existsSync(DATA_DIR)) {
    console.error(`Dataset directory not found: ${DATA_DIR}`);
    process.exit(1);
  }

  const jsonFiles = fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith('.json'));

  // Build lookup map from question text -> optionDiagrams + latexOptions
  const sourceByText = new Map<string, any>();

  for (const file of jsonFiles) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.questions) ? raw.questions : [];
      for (const q of list) {
        const hasOptDiag =
          Boolean(q.optionsHaveDiagrams) ||
          (q.optionDiagrams && Object.values(q.optionDiagrams).some(Boolean)) ||
          (Array.isArray(q.latexOptions) && q.latexOptions.some((o: any) => o?.diagramPath));
        if (!hasOptDiag) continue;

        const text = String(q.latexQuestion ?? q.text ?? q.question ?? q.questionText ?? '').trim();
        if (text) {
          sourceByText.set(text, q);
        }
      }
    } catch {
      // skip invalid/empty json files
    }
  }

  console.log(`Found ${sourceByText.size} source questions with option diagrams.`);

  const dbQuestions = await prisma.question.findMany({
    where: { isActive: true, type: { not: 'NUMERICAL' } },
    select: { id: true, text: true, options: true },
  });

  let updatedCount = 0;
  let copiedAssets = 0;

  for (const dbQ of dbQuestions) {
    if (!Array.isArray(dbQ.options)) continue;
    const src = sourceByText.get(dbQ.text.trim());

    let changed = false;
    const updatedOptions = await Promise.all(
      dbQ.options.map(async (opt: any, idx: number) => {
        let currentText =
          typeof opt === 'string' ? opt : String(opt?.text ?? opt?.latex ?? '');

        // Clean up legacy serialized option objects (e.g. {"key":"1","latex":"","hasDiagram":true,"bbox":[...]})
        if (currentText.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(currentText);
            if (parsed && typeof parsed === 'object' && ('latex' in parsed || 'hasDiagram' in parsed || 'bbox' in parsed)) {
              currentText = String(parsed.latex ?? parsed.text ?? parsed.value ?? '');
              changed = true;
            }
          } catch {
            // not JSON, leave as-is
          }
        }

        const existingImg =
          typeof opt === 'object' && opt !== null ? opt.imageUrl : null;
        if (existingImg) {
          return changed ? { ...opt, text: currentText } : opt;
        }

        const cand = src
          ? src.optionDiagrams?.[idx] ||
            src.optionDiagrams?.[String(idx + 1)] ||
            (Array.isArray(src.latexOptions) ? src.latexOptions[idx]?.diagramPath : null) ||
            null
          : null;

        if (cand && typeof cand === 'string') {
          const copiedUrl = await copyDiagramAsset(cand);
          if (copiedUrl) {
            changed = true;
            copiedAssets++;
            return { text: currentText, imageUrl: copiedUrl };
          }
        }
        return changed ? currentText : opt;
      })
    );

    if (changed) {
      await prisma.question.update({
        where: { id: dbQ.id },
        data: { options: updatedOptions as any },
      });
      updatedCount++;
    }
  }

  console.log(
    `Updated ${updatedCount} existing DB questions with ${copiedAssets} option diagram assets.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
