export default function AidTypesLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="space-y-2">
        <div className="h-7 w-40 rounded bg-slate-200" />
        <div className="h-4 w-72 rounded bg-slate-100" />
      </div>
      <div className="h-28 rounded-2xl border border-slate-200 bg-white" />
      <div className="space-y-2.5">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-16 rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}
