import prisma from '../src/config/database';
import { normalizeChapterName } from '../src/utils/chapterNormalizer';

async function main() {
  const subjects = await prisma.subject.findMany({
    include: {
      chapters: {
        include: { _count: { select: { questions: true } } },
        orderBy: { name: 'asc' },
      },
    },
  });

  let mergedChapters = 0;
  let movedQuestions = 0;

  for (const subject of subjects) {
    if (subject.chapters.length === 0) continue;

    // Group chapters by their normalized canonical name
    const groups = new Map<string, typeof subject.chapters>();
    for (const ch of subject.chapters) {
      const targetName = normalizeChapterName(ch.name, subject.name) || ch.name;
      const list = groups.get(targetName) || [];
      list.push(ch);
      groups.set(targetName, list);
    }

    for (const [targetName, group] of groups.entries()) {
      // Pick existing chapter that already has the canonical name, or the first one
      let primary = group.find((c) => c.name === targetName) || group[0];

      if (primary.name !== targetName) {
        primary = await prisma.chapter.update({
          where: { id: primary.id },
          data: { name: targetName },
          include: { _count: { select: { questions: true } } },
        });
      }

      for (const dup of group) {
        if (dup.id === primary.id) continue;

        const updateRes = await prisma.question.updateMany({
          where: { chapterId: dup.id },
          data: { chapterId: primary.id },
        });
        movedQuestions += updateRes.count;

        await prisma.chapter.delete({ where: { id: dup.id } });
        mergedChapters++;
      }
    }
  }

  console.log(
    `Chapter normalization complete: merged ${mergedChapters} duplicate chapters, reassigned ${movedQuestions} questions.`
  );

  const after = await prisma.subject.findMany({
    include: {
      chapters: {
        include: { _count: { select: { questions: true } } },
        orderBy: { name: 'asc' },
      },
    },
  });
  for (const s of after) {
    if (s.chapters.length > 0) {
      console.log(`SUBJECT: ${s.name} (${s.chapters.length} chapters)`);
      for (const c of s.chapters) {
        console.log(`  - ${c.name} (${c._count.questions} qs)`);
      }
    }
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
