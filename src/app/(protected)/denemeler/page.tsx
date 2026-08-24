import { ExamDashboard } from "@/components/exam-dashboard";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { getUserPracticeExams } from "@/lib/exams";

export default async function DenemelerPage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const exams = await getUserPracticeExams(user.id);
  return <ExamDashboard exams={exams} examTrack={user.examTrack} />;
}
