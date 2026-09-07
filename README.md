This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

Notes:
Mobile layouts target widths of 320 CSS pixels and up, including portrait and landscape. The supported iPhone browser baseline is Safari/iOS 16.4+, required by Next.js 16 and Tailwind CSS 4. Screen-width support does not mean support for the original browsers on iPhone 3G/3GS or other devices limited to older iOS versions; those require a separate legacy implementation.

1. Work Orders will be ID'ed: KR-XXXX

Work Order Postgres:
    id: 'KR-1847',
    contractor: 'Manuel HVAC'
    title: 'Capacitor replacement',
    description: 'Saved homeowner $9,116 vs. a competing replacement quote.',
    location: { city: 'Mesa', state: 'AZ', zip: '85201' },
    completedDate: 'Feb 8, 2025',
    totalPaid: 284,
    proName: 'Desert Cool',
    proInitials: 'DC',
    proId: 'desert-cool',
    photos: [],
    photoCount: 8,
    verifiedAtMonths: 12,
    isFairPrice: true,

2. Front page will pull from Google Maps API Key
3. Will Use Google Places Autocomplete API Key.

## Founder admin setup

The internal operations console lives at `/admin`. Before using it:

1. In the Neon SQL Editor, run [`scripts/admin-schema.sql`](./scripts/admin-schema.sql).
2. Add your own account email to `ADMIN_EMAILS` in `.env.local` and your Vercel environment variables. Multiple emails can be separated by commas.
3. Ensure `BLOB_READ_WRITE_TOKEN` is available if you want to upload work-order photos from the admin form.

Only an authenticated account whose email is included in `ADMIN_EMAILS` can access admin pages or run admin mutations.

## Customer-table unification

Kraftec uses `customers` as the single source of truth for both booking and login data. For an existing database that still has `customer_accounts`, deploy the unified-customer code and then run [`scripts/unify-customers.sql`](./scripts/unify-customers.sql) once in Neon. It copies credentials into `customers`, preserves valid sessions, and removes the duplicate table only after verification.
