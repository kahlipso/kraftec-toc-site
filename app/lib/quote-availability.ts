import { redirect } from 'next/navigation';

// Re-enable the form, submissions and their entry points together.
export const quoteCheckerEnabled = false;

export function requireQuoteChecker() {
  if (!quoteCheckerEnabled) redirect('/services');
}
