export default function BulkPrintLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-56 rounded bg-slate-200" />
        <div className="h-11 w-40 rounded-xl bg-slate-200" />
      </div>
      <div className="mx-auto h-96 max-w-2xl rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
