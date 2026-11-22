export function SearchBox({ className = "" }: { className?: string }) {
  return (
    <form action="/listings" method="get" role="search" className={`flex min-w-0 ${className}`}>
      <label htmlFor="site-search" className="sr-only">
        Search listings
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        placeholder="Search for anything"
        className="h-11 min-w-0 flex-1 rounded-l-lg bg-white px-3 text-ink placeholder:text-muted"
      />
      <button type="submit" className="h-11 rounded-r-lg bg-ink px-4 text-white">
        Search
      </button>
    </form>
  );
}
