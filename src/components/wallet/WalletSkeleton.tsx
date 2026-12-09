export function WalletSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <p className="sr-only" role="status">
        Loading this wallet from CoinGecko
      </p>
      <section className="card p-5 sm:p-6">
        <div className="skeleton h-3 w-40" />
        <div className="skeleton mt-4 h-9 w-56" />
        <div className="skeleton mt-4 h-3.5 w-full max-w-2xl" />
        <div className="skeleton mt-2 h-3.5 w-3/4 max-w-xl" />
        <div className="skeleton mt-7 h-3 w-full rounded-full" />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {[64, 72, 56, 68, 60].map((w, i) => (
            <div key={i} className="skeleton h-3" style={{ width: w }} />
          ))}
        </div>
      </section>
      <section className="card p-5 sm:p-6">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton mt-3 h-5 w-48" />
        <div className="mt-6 space-y-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="skeleton size-7 shrink-0 rounded-full" />
              <div className="skeleton h-3.5 w-28" />
              <div className="skeleton ml-auto h-3.5 w-16" />
              <div className="skeleton hidden h-3.5 w-20 sm:block" />
              <div className="skeleton hidden h-6 w-20 sm:block" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
