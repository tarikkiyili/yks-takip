import type { Metadata } from "next";
import { SubjectDetailPage } from "@/components/pages/subject-detail";
import { WhenReady } from "@/components/shell/page";
import { getSubject, subjectLabel, SUBJECTS } from "@/lib/yks/curriculum";

export const dynamicParams = false;
export const generateStaticParams = () => SUBJECTS.map((subject) => ({ subjectId: subject.id }));

type Props = { params: Promise<{ subjectId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const subject = getSubject((await params).subjectId);
  return { title: subject ? subjectLabel(subject) : "Ders" };
}

export default async function Route({ params }: Props) {
  const { subjectId } = await params;
  return (
    <WhenReady title={subjectLabel(getSubject(subjectId)!)}>
      <SubjectDetailPage subjectId={subjectId} />
    </WhenReady>
  );
}
