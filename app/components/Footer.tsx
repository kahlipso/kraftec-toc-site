import { Inter } from 'next/font/google';
import Link from 'next/link';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '700']
})

export default function Footer() {
  return (
    <footer className={`${inter.className} bg-white px-4 py-10 sm:px-8 sm:py-12`}>
      <div className="flex flex-wrap justify-between gap-10 mx-auto">

        <div className="min-w-0 max-w-md tracking-wider">
          <h2 className="text-xl text-black font-semibold">Kraftec</h2>
          <p className="text-base text-taupe-500 py-3">
            The fair-price layer for home services.
            Free for homeowners, forever. <br/>
            Built so honest pros can finally win on honesty.
          </p>
          <br />
          <p className="text-black">2961 Medinah Ct.,</p>
          <p className="text-black">Atlanta, GA 30341</p>
          <p className="text-black">info@mykraftec.com</p>
          <p className="text-black">Tel: 678-666-0040</p>
        </div>

        <div className="grid w-full grid-cols-2 gap-x-5 gap-y-8 sm:w-auto sm:grid-cols-3 sm:gap-10 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">

          <div>
            <h2 className="text-xl text-black font-semibold">Features</h2>
            <ul className="flex flex-col gap-2 text-base text-taupe-500 py-3">
              <li><Link href="/">Core features</Link></li>
              <li><Link href="/">Pro experience</Link></li>
              <li><Link href="/">Integrations</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl text-black font-semibold">Learn more</h2>
            <ul className="flex flex-col gap-2 text-sm text-gray-500 py-3">
              <li><Link href="/">Blog</Link></li>
              <li><Link href="/">Case studies</Link></li>
              <li><Link href="/">Customer stories</Link></li>
              <li><Link href="/">Best practices</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl text-black font-semibold">Support</h2>
            <ul className="flex flex-col gap-2 text-sm text-gray-500 py-3">
              <li><Link href="/">Contact</Link></li>
              <li><Link href="/">Support</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/terms">Terms of Service</Link></li>
            </ul>
          </div>

        </div>

      </div>

      <br/>
      <br/>
      <br/>
    </footer>
  );
}