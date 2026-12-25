import Image from 'next/image';
import Link from 'next/link';

export const primaryAction = 'inline-flex min-h-12 items-center justify-center rounded-xl bg-[#d01111] px-5 font-semibold text-white hover:bg-[#ab1010] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d01111]';
export const textAction = 'font-semibold text-[#b80f0f] hover:underline';

export function TradeCard({ href, label, icon, description }: {
  href: string; label: string; icon: string; description?: string | null;
}) {
  return (
    <Link href={href} className="flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-[#e5e5e5] bg-white px-2 py-3 text-center shadow-sm hover:border-[#d01111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d01111] min-[641px]:min-h-[123px] min-[641px]:rounded-2xl">
      <Image src={`/service-icons/${icon}.svg`} alt="" width={35} height={35} className="mb-1 size-[27px] min-[641px]:size-[35px]" />
      <span className="text-sm font-bold leading-tight text-zinc-900">{label}</span>
      {description && <span className="text-xs text-zinc-600">{description}</span>}
    </Link>
  );
}

export function CatalogBreadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap gap-2 text-sm text-zinc-600">
        <li><Link href="/services" className={textAction}>Services</Link></li>
        {items.map((item) => (
          <li key={item.label} className="flex gap-2">
            <span aria-hidden="true">›</span>
            {item.href ? <Link href={item.href} className={textAction}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function SearchResults({ results, clear, query }: {
  results: { href: string; name: string; type: string; context: string }[];
  clear: string;
  query: string;
}) {
  return (
    <section className="min-w-0 py-4" aria-label="Search results">
      {results.length ? (
        <>
          <h2 className="mb-4 text-lg font-bold">Search results</h2>
          <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
            {results.map((result) => (
              <li key={result.href}>
                <Link className="block break-words px-4 py-3 hover:bg-zinc-50"
                  href={`${result.href}?${new URLSearchParams({ problem: query })}`}>
                  <p className="text-xs text-zinc-600">{result.type} · {result.context}</p>
                  <p className="mt-1 font-semibold">{result.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : <h2 className="text-lg font-bold">No matching services found</h2>}
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <Link href={clear} className={textAction}>Clear search</Link>
        <Link href="/services" className={textAction}>View all services</Link>
      </div>
    </section>
  );
}

export const catalogShell = 'mx-auto w-full max-w-[1168px] min-w-0 px-4 py-8 text-zinc-900 sm:px-6 sm:py-12';
