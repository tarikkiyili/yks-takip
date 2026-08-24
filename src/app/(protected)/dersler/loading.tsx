import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function SummarySkeleton() {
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

function SubjectCardSkeleton() {
  return (
    <Card className="min-h-[248px] rounded-xl border-slate-200/90 shadow-none">
      <CardHeader className="space-y-4 p-5 pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-10 rounded-md" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-5 w-28" />
          </div>
          <Skeleton className="size-9 rounded-lg" />
        </div>
      </CardHeader>
      <CardContent className="p-5 pt-1">
        <div className="flex items-end justify-between">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="mt-2 h-2 w-full rounded-full" />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3.5 w-14" />
          </div>
        </div>
        <div className="mt-5 flex justify-between">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 w-20" />
        </div>
      </CardContent>
    </Card>
  );
}

function SectionSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-5 w-28" />
          </div>
          <Skeleton className="ml-[42px] h-3.5 w-72 max-w-[70vw]" />
        </div>
        <Skeleton className="hidden h-3.5 w-24 sm:block" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <SubjectCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export default function DerslerLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-7 pb-10">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-[460px] max-w-[80vw]" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-36 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <SummarySkeleton key={index} />
        ))}
      </section>

      <Skeleton className="h-[74px] w-full rounded-xl" />

      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <Skeleton className="h-10 w-52 rounded-lg" />
        <Skeleton className="h-9 w-40 rounded-lg" />
      </div>

      <SectionSkeleton />
      <SectionSkeleton />
    </div>
  );
}
