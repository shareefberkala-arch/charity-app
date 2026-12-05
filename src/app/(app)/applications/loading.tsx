export default function ApplicationsLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-100" />
        </div>
        <div className="h-12 w-36 rounded-xl bg-slate-200" />
      </div>

      <div className="flex gap-2">
        <div className="h-10 w-24 rounded-full bg-slate-200" />
        <div className="h-10 w-24 rounded-full bg-slate-100" />
        <div className="h-10 w-24 rounded-full bg-slate-100" />
        <div className="h-10 w-24 rounded-full bg-slate-100" />
      </div>

      <div className="h-20 rounded-2xl border border-slate-200 bg-white" />

      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-40 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="flex gap-3">
              <div className="h-14 w-14 shrink-0 rounded-xl bg-slate-200" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="h-3.5 w-24 rounded bg-slate-100" />
                <div className="h-3.5 w-32 rounded bg-slate-100" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
