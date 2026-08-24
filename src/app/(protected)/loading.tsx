function Skeleton({ className }: { className: string }) {
  return (
    <div className={`animate-pulse rounded-md bg-slate-200/75 ${className}`} />
  );
}

export default function HomeLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 pb-10">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <Skeleton className="h-3 w-36" />
          <Skeleton className="mt-3 h-8 w-64" />
          <Skeleton className="mt-3 h-4 w-[min(540px,75vw)]" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-3 h-7 w-16" />
                <Skeleton className="mt-2 h-3 w-24" />
              </div>
              <Skeleton className="size-8" />
            </div>
            {index < 5 && (
              <Skeleton className="mt-3 h-1.5 w-full rounded-full" />
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.72fr)]">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-2 h-5 w-48" />
            <Skeleton className="mt-2 h-3 w-56" />
          </div>
          <div className="space-y-1 px-5 py-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 border-b border-slate-100 py-3.5 last:border-0"
              >
                <Skeleton className="size-8 shrink-0" />
                <div className="flex-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-2 h-4 w-3/5" />
                </div>
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-2 h-6 w-32" />
                </div>
                <Skeleton className="size-9" />
              </div>
              <Skeleton className="mt-6 h-20 w-full" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.9fr_1fr]">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-5 w-44" />
            <Skeleton className="mt-5 h-44 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
