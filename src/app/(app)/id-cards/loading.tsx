export default function IdCardsLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-100" />
        </div>
        <div className="h-12 w-36 rounded-xl bg-slate-200" />
      </div>

      <div className="h-20 rounded-2xl border border-slate-200 bg-white" />

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-12 rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
