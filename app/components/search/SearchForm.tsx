export default function SearchForm({
  initialQuery,
}: {
  initialQuery: string;
}) {
  return (
    <form action="/find" role="search" className="mt-4 flex gap-2 max-[450px]:grid">
      <label htmlFor="search-q" className="sr-only">
      Søg efter genstand...
      </label>

      <input
        id="search-q"
        name="q"
        type="search"
        autoFocus
        defaultValue={initialQuery}
        placeholder="Søg efter en genstand..."
        className="mt-2 h-11 flex-1 rounded-sm border border-line bg-white px-5 text-[15px] text-navy placeholder:text-muted focus:border-orange focus:outline-none focus:ring-1 focus:ring-orange"
      />
      <button
        type="submit"
        className="mt-2 h-11 rounded-sm bg-orange px-7 text-[16px] font-medium text-white transition-colors hover:bg-orange-dark"
      >
        Søg
      </button>
    </form>
  );
}