export default function AdminLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="skeleton h-9 w-48" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="skeleton h-64" />
    </div>
  );
}
