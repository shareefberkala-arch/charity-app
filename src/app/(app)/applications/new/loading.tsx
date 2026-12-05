export default function NewApplicationLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-slate-200" />
        <div className="h-7 w-48 rounded bg-slate-200" />
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="h-28 rounded-2xl bg-slate-100" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-12 rounded-xl bg-slate-100" />
          ))}
        </div>
        <div className="h-24 rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
