export default function UsersLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-32 rounded bg-slate-200" />
          <div className="h-4 w-64 rounded bg-slate-100" />
        </div>
        <div className="h-12 w-40 rounded-xl bg-slate-200" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="h-5 w-36 rounded bg-slate-200" />
            <div className="mt-2 h-3.5 w-28 rounded bg-slate-100" />
            <div className="mt-4 h-3.5 w-44 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
