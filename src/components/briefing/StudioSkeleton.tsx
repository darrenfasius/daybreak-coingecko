export function StudioSkeleton({ label }: { label: string }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[20rem_1fr]" aria-busy="true">
      <p className="sr-only" role="status">
        {label}
      </p>
      <aside className="space-y-3">
        <div className="skeleton h-3 w-16" />
        <div className="space-y-1.5 pt-1">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="skeleton h-9 w-full rounded-lg" />
          ))}
        </div>
      </aside>
      <div className="skeleton aspect-video w-full rounded-2xl" />
    </div>
  );
}
