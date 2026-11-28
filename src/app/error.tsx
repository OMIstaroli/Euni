"use client";

/** Friendly page for unexpected errors (for example a form value we didn't expect). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-slate-700">
        Sorry, that didn&apos;t work. Please check what you typed and try again. Nothing you saved before is lost.
      </p>
      <div className="flex gap-3">
        <button onClick={() => reset()} className="rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white">Try again</button>
        <a href="/" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium">Go to the start page</a>
      </div>
    </div>
  );
}
