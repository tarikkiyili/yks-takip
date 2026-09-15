import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { subjects } from "./seed-data/subjects";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const keptSubjectIds: string[] = [];

  for (const subject of subjects) {
    const created = await prisma.subject.upsert({
      where: { name_examType: { name: subject.name, examType: subject.examType } },
      update: {
        category: subject.category,
        order: subject.order,
      },
      create: {
        name: subject.name,
        examType: subject.examType,
        category: subject.category,
        order: subject.order,
      },
    });
    keptSubjectIds.push(created.id);

    for (const [index, topic] of subject.topics.entries()) {
      await prisma.topic.upsert({
        where: { subjectId_name: { subjectId: created.id, name: topic.name } },
        update: {
          zorluk: topic.zorluk,
          uzunluk: topic.uzunluk,
          order: index,
        },
        create: {
          name: topic.name,
          zorluk: topic.zorluk,
          uzunluk: topic.uzunluk,
          order: index,
          subjectId: created.id,
        },
      });
    }

    const keptTopicNames = subject.topics.map((t) => t.name);
    const { count: removedTopics } = await prisma.topic.deleteMany({
      where: { subjectId: created.id, name: { notIn: keptTopicNames } },
    });

    console.log(
      `${subject.examType} ${subject.name}: ${subject.topics.length} konu` +
        (removedTopics ? ` (${removedTopics} eski konu silindi)` : "")
    );
  }

  // seed-data'dan tamamen kaldırılan dersleri (ve kademeli olarak konularını /
  // ilerleme kayıtlarını) veritabanından da temizle.
  const { count: removedSubjects } = await prisma.subject.deleteMany({
    where: { id: { notIn: keptSubjectIds } },
  });
  if (removedSubjects) {
    console.log(`${removedSubjects} eski ders (ve konuları) silindi`);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
