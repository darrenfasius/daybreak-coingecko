import { SectionSkeleton } from "@/components/ui/Section";

export default function CoinLoading() {
  return (
    <div className="relative" aria-busy="true">
      <div className="daybreak-glow" aria-hidden />
      <p className="sr-only" role="status">
        Loading this coin from CoinGecko
      </p>
      <div className="relative mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <div className="skeleton size-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <div className="skeleton h-7 w-48" />
                <div className="skeleton mt-2 h-3 w-32" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {[72, 56, 88, 64].map((w, i) => (
                <div key={i} className="skeleton h-5 rounded-md" style={{ width: w }} />
              ))}
            </div>
            <div className="mt-4 max-w-prose space-y-2">
              <div className="skeleton h-3.5 w-full" />
              <div className="skeleton h-3.5 w-full" />
              <div className="skeleton h-3.5 w-2/3" />
            </div>
            <div className="skeleton mt-5 h-9 w-40 rounded-lg" />
          </div>
          <div className="card p-5 sm:p-6">
            <div className="skeleton h-6 w-28" />
            <div className="skeleton mt-4 h-3 w-24" />
            <div className="mt-4 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-4 w-full" />
              ))}
            </div>
          </div>
        </header>
        <div className="grid gap-6 lg:grid-cols-3">
          <SectionSkeleton className="lg:col-span-2" height={420} />
          <SectionSkeleton height={420} />
        </div>
      </div>
    </div>
  );
}
