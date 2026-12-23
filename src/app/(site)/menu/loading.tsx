export default function MenuLoading() {
  return (
    <div className="container-page py-10" aria-busy="true">
      <div className="skeleton h-10 w-48" />
      <div className="skeleton mt-6 h-11 w-full" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="card overflow-hidden">
            <div className="skeleton aspect-[4/3] rounded-none" />
            <div className="space-y-2 p-4">
              <div className="skeleton h-5 w-3/4" />
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-9 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
