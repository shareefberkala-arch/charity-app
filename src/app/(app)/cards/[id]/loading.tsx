export default function CardLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-slate-200" />
          <div className="space-y-2">
            <div className="h-6 w-44 rounded bg-slate-200" />
            <div className="h-3.5 w-60 rounded bg-slate-100" />
          </div>
        </div>
        <div className="h-12 w-40 rounded-xl bg-slate-200" />
      </div>

      <div className="flex flex-col items-center gap-6 md:flex-row md:justify-center">
        <div className="h-[54mm] w-[85.6mm] rounded-xl bg-slate-200" />
        <div className="h-[54mm] w-[85.6mm] rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}
