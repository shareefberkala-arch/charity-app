export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-28 rounded bg-slate-200" />
            <div className="h-7 w-48 rounded bg-slate-200" />
            <div className="h-4 w-64 rounded bg-slate-100" />
          </div>
          <div className="h-16 w-28 rounded-2xl bg-slate-100" />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 h-5 w-44 rounded bg-slate-200" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-20 rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-60 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2" />
        <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6" />
        <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6" />
      </div>
    </div>
  );
}
