function Skeleton({ className }: { className: string }) {
  return (
    <div className={`animate-pulse rounded-md bg-slate-200/75 ${className}`} />
  );
}

export default function AnalyticsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 pb-10">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <Skeleton className="h-3 w-36" />
          <Skeleton className="mt-3 h-8 w-64" />
          <Skeleton className="mt-3 h-4 w-[min(620px,80vw)]" />
        </div>
        <Skeleton className="h-10 w-full sm:w-72" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-16" />
            <Skeleton className="mt-2 h-3 w-28" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(310px,0.72fr)]">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-2 h-5 w-44" />
          <div className="mt-8 flex h-56 items-end gap-3 border-b border-slate-200 px-4 pb-2">
            {[40, 58, 48, 72, 64, 84, 76, 92].map((height, index) => (
              <div
                key={index}
                className="flex-1 animate-pulse rounded-t-md bg-slate-200/75"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-2 h-5 w-32" />
          <div className="mt-6 space-y-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="border-b border-slate-100 pb-4 last:border-0"
              >
                <Skeleton className="h-3 w-28" />
                <Skeleton className="mt-2 h-6 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.75fr)]">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Skeleton className="h-5 w-56" />
          <div className="mt-6 space-y-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="grid grid-cols-[1.2fr_1fr_0.7fr_1fr] items-center gap-5 border-b border-slate-100 pb-4"
              >
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-2 w-full" />
                <Skeleton className="h-5 w-12" />
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Skeleton className="h-5 w-40" />
          <div className="mt-6 space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
