import Link from 'next/link';
import Image from 'next/image';
import { Inter } from 'next/font/google';
import NavbarAuth from './NavbarAuth';
import { quoteCheckerEnabled } from '@/app/lib/quote-availability';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '700']
})

export default function Navbar() {
  return (
    <header className={`${inter.className} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 bg-white border-b border-gray-200 lg:flex lg:justify-between lg:px-6`}>

      <Link className="inline-flex min-h-11 items-center w-36 sm:w-48 lg:w-60" href="/" aria-label="Kraftec home">
        <Image
          src="/kraftec-logo-full.png"
          alt="Kraftec Logo"
          width={240}
          height={70}
          className="h-auto w-full"
        />
      </Link>

      <nav aria-label="Main navigation" className="col-span-2 row-start-2 mt-2 min-w-0 lg:mt-0">
        <ul className="text-sm sm:text-base text-black grid grid-cols-2 gap-x-3 list-none sm:flex sm:justify-center sm:gap-6 xl:gap-12 [&_a]:flex [&_a]:min-h-11 [&_a]:items-center [&_a]:justify-center">
          <li><Link href="/" className="hover:text-black/50 active:scale-95 inline-block">Home</Link></li>
          <li>
            {quoteCheckerEnabled ? (
              <Link href="/check-quote" className="hover:text-black/50 active:scale-95 inline-block">Find Pro</Link>
            ) : (
              <span role="link" aria-disabled="true" className="flex min-h-11 cursor-not-allowed items-center justify-center text-gray-400">
                Find Pro
              </span>
            )}
          </li>
          <li><Link href="/services" className="hover:text-black/50 active:scale-95 inline-block">Price Check</Link></li>
          <li><Link href="/why-us" className="hover:text-black/50 active:scale-95 inline-block">Why Us</Link></li>
        </ul>
      </nav>

      <div className="text-black nav-login col-start-2 row-start-1 max-w-32 break-words text-right [&_.btn]:inline-flex [&_.btn]:min-h-11 [&_.btn]:items-center [&_.btn]:px-3">
        <NavbarAuth />
      </div>
    </header>
  );
}
