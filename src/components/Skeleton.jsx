export function SkeletonBox({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-slate-200/80 dark:bg-[#1C1B2B] ${className}`}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="surface-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <SkeletonBox className="h-4 w-28" />
              <SkeletonBox className="h-10 w-10 rounded-xl" />
            </div>
            <SkeletonBox className="h-8 w-36" />
            <SkeletonBox className="h-3.5 w-24" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 surface-card p-6 space-y-4">
          <SkeletonBox className="h-5 w-44" />
          <SkeletonBox className="h-64 w-full" />
        </div>
        <div className="surface-card p-6 space-y-4">
          <SkeletonBox className="h-5 w-40" />
          <SkeletonBox className="h-64 w-full rounded-full max-w-[220px] mx-auto" />
        </div>
      </div>
    </div>
  );
}
