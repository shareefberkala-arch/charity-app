export default function AppRouteLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="h-4 w-28 rounded bg-slate-200" />
        <div className="mt-2 h-7 w-48 rounded bg-slate-200" />
        <div className="mt-3 h-4 w-full max-w-md rounded bg-slate-100" />
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-14 rounded-2xl border border-slate-200 bg-white" />
        <div className="h-14 rounded-2xl border border-slate-200 bg-white" />
        <div className="h-14 rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
