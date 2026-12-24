import { addDays, type DayKey } from "@/lib/dates";
import type { AppData, Review } from "@/lib/store/types";
import { getTopic, subjectsForTrack } from "@/lib/yks/curriculum";

/** Konu bittikten sonra tekrarların kaçıncı günde yapılacağı. */
export const REVIEW_STEPS = [1, 3, 7, 14, 30, 60];

export type Recall = "forgot" | "hard" | "good";

export const firstReview = (today: DayKey): Review => ({
  stage: 0, next: addDays(today, REVIEW_STEPS[0]), last: null,
});

export function answerReview(review: Review, recall: Recall, today: DayKey): Review {
  if (recall === "forgot") return { stage: 0, next: addDays(today, 1), last: today };
  if (recall === "hard") {
    // Basamak değişmez; aralığın yarısı kadar sonra yeniden sorulur.
    const gap = Math.max(1, Math.round(REVIEW_STEPS[Math.min(review.stage, 5)] / 2));
    return { stage: review.stage, next: addDays(today, gap), last: today };
  }
  const stage = review.stage + 1;
  return {
    stage,
    next: stage < REVIEW_STEPS.length ? addDays(today, REVIEW_STEPS[stage]) : null,
    last: today,
  };
}

/** Eskiden bitirilmiş konuları yığmadan, günde `perDay` konu olacak şekilde sıraya koyar. */
export function spreadReviews(data: AppData, today: DayKey, perDay = 5): AppData {
  const topics = { ...data.topics };
  let index = 0;
  for (const subject of subjectsForTrack(data.profile.track)) {
    for (const topic of subject.topics) {
      const state = topics[topic.id];
      if (!state?.done || state.review) continue;
      topics[topic.id] = {
        ...state,
        review: { stage: 2, next: addDays(today, Math.floor(index / perDay)), last: null },
      };
      index += 1;
    }
  }
  return index ? { ...data, topics } : data;
}

export interface ReviewItem {
  topicId: string;
  name: string;
  subjectId: string;
  review: Review & { next: DayKey };
}

export function reviewQueue(data: AppData): ReviewItem[] {
  const allowed = new Set(subjectsForTrack(data.profile.track).map((subject) => subject.id));
  return Object.entries(data.topics)
    .flatMap(([topicId, state]) => {
      const topic = getTopic(topicId);
      if (!topic || !allowed.has(topic.subjectId) || !state.done || !state.review?.next) return [];
      return [{
        topicId, name: topic.name, subjectId: topic.subjectId,
        review: { ...state.review, next: state.review.next },
      }];
    })
    .sort((a, b) => a.review.next.localeCompare(b.review.next));
}
