import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function MetricSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2.5">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="size-8 rounded-lg" />
      </div>
    </div>
  );
}

function TopicSkeleton() {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Skeleton className="size-5 shrink-0 rounded-md" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-48 max-w-[55vw]" />
          <div className="flex gap-2">
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-5 w-20 rounded-md" />
          </div>
        </div>
      </div>
      <Skeleton className="h-5 w-24" />
    </div>
  );
}

export default function SubjectLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header>
        <Skeleton className="h-4 w-28" />
        <div className="mt-4 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-6 w-12 rounded-md" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-[520px] max-w-[80vw]" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-32 rounded-lg" />
            <Skeleton className="h-10 w-40 rounded-lg" />
          </div>
        </div>
      </header>

      <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        <div className="grid lg:grid-cols-[1.45fr_1fr]">
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <div className="space-y-2.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-10 w-40" />
              </div>
              <Skeleton className="size-10 rounded-xl" />
            </div>
            <Skeleton className="mt-5 h-2.5 w-full rounded-full" />
            <div className="mt-2.5 flex justify-between">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <div className="border-t border-slate-200 bg-slate-50/60 p-5 sm:p-6 lg:border-l lg:border-t-0">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-4 h-5 w-44" />
            <Skeleton className="mt-2 h-4 w-full" />
            <Skeleton className="mt-1.5 h-4 w-4/5" />
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-6 w-16 rounded-md" />
              <Skeleton className="h-6 w-20 rounded-md" />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <MetricSkeleton key={index} />
        ))}
      </section>

      <Card className="overflow-hidden rounded-xl border-slate-200/80 shadow-none">
        <CardHeader className="border-b border-slate-200 p-4 sm:p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-7 rounded-md" />
              </div>
              <Skeleton className="h-4 w-80 max-w-[75vw]" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-10 w-64 max-w-[65vw] rounded-lg" />
              <Skeleton className="h-10 w-14 rounded-lg" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-8 w-20 rounded-md" />
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-28 rounded-md" />
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 px-4 py-0 sm:px-5">
          {Array.from({ length: 8 }).map((_, index) => (
            <TopicSkeleton key={index} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
