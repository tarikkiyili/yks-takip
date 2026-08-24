import { Skeleton } from "@/components/ui/skeleton";

function MetricSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2.5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="size-8 rounded-lg" />
      </div>
    </div>
  );
}

function DaySkeleton({ index }: { index: number }) {
  return (
    <div className="grid sm:grid-cols-[118px_minmax(0,1fr)]">
      <div className="border-b border-slate-100 bg-slate-50/70 p-4 sm:border-b-0 sm:border-r sm:p-5">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="mt-3 h-4 w-16" />
        <Skeleton className="mt-2 h-3 w-14" />
        <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
        <Skeleton className="mt-2 h-3 w-12" />
      </div>
      <div className="divide-y divide-slate-100 p-3 sm:p-4">
        {Array.from({ length: index === 2 ? 2 : 3 }).map((_, topicIndex) => (
          <div
            key={topicIndex}
            className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-40 max-w-[38vw]" />
              </div>
            </div>
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProgramLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-[560px] max-w-[80vw]" />
        </div>
        <Skeleton className="h-10 w-72 rounded-lg" />
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <MetricSkeleton key={index} />
        ))}
      </section>

      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <Skeleton className="h-10 w-72 rounded-lg" />
        <Skeleton className="h-9 w-40 rounded-lg" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[350px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-slate-200/80 bg-white">
          <div className="border-b border-slate-100 p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-3 w-52" />
          </div>
          <div className="space-y-6 p-5">
            <div>
              <Skeleton className="h-3 w-24" />
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-9 rounded-lg" />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-14 rounded-lg" />
            </div>
            <div>
              <Skeleton className="h-3 w-32" />
              <div className="mt-3 space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 rounded-lg" />
                ))}
              </div>
            </div>
            <div>
              <Skeleton className="h-3 w-28" />
              <div className="mt-3 space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-14 rounded-lg" />
                ))}
              </div>
            </div>
          </div>
        </aside>

        <main className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-3 w-44" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28 rounded-lg" />
              <Skeleton className="h-9 w-28 rounded-lg" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 3 }).map((_, index) => (
              <DaySkeleton key={index} index={index} />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
