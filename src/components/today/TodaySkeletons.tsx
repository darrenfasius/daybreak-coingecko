export function HeroSkeleton() {
  return (
    <section className="grid gap-6 lg:grid-cols-[1.05fr_1fr]" aria-busy="true">
      <p className="sr-only" role="status">
        Loading today&apos;s market from CoinGecko
      </p>
      <div className="flex min-w-0 flex-col gap-8 py-2 lg:pt-4">
        <div>
          <div className="skeleton my-0.5 h-3 w-56" />
          <div className="mt-3 text-3xl leading-[1.1] sm:text-[2.6rem]">
            <div className="flex h-[1.1em] items-center">
              <div className="skeleton h-[0.75em] w-full max-w-md" />
            </div>
            <div className="flex h-[1.1em] items-center">
              <div className="skeleton h-[0.75em] w-2/3 max-w-xs" />
            </div>
          </div>
        </div>
        <ul className="space-y-3">
          {["w-3/5", "w-2/5", "w-1/3", "w-3/4"].map((w, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
              <span className="skeleton mt-2 size-1.5 shrink-0 rounded-full" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex h-[1.625em] items-center">
                  <span className="skeleton h-3.5 w-full" />
                </span>
                <span className="flex h-[1.625em] items-center">
                  <span className={`skeleton h-3.5 ${w}`} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card min-w-0 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="skeleton my-0.5 h-3 w-36" />
            <div className="skeleton mt-2 h-10 w-44" />
            <div className="skeleton mt-1 h-4 w-32" />
          </div>
          <div className="skeleton h-9 w-44 rounded-[10px]" />
        </div>
        <div className="skeleton mt-5 h-[226px] w-full lg:h-[190px]" />
        <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <div className="skeleton h-4 w-16" />
              <div className="skeleton mt-0.5 h-6 w-20" />
              <div className="skeleton mt-0.5 h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PulseSkeleton() {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="card flex min-w-0 flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className="skeleton size-5 shrink-0 rounded-full" />
              <span className="skeleton h-3.5 w-16" />
            </span>
            <span className="skeleton h-5 w-12 rounded-md" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
            <span className="skeleton h-6 w-24 sm:h-7" />
            <span className="skeleton h-[30px] w-[88px]" />
          </div>
          <div className="skeleton h-4 w-24" />
        </li>
      ))}
    </ul>
  );
}
