import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { NavLink } from "@/components/ui";
import { currentStudent, isAdmin } from "@/lib/session";
import { signOutAction } from "./actions";

export const metadata: Metadata = {
  title: "Euni",
  description: "One profile for applying to universities across Europe",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const student = await currentStudent();
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 py-2">
            <Link href="/" className="mr-4 text-xl font-bold text-brand">Euni</Link>
            {student && (
              <>
                <NavLink href="/profile">My profile</NavLink>
                <NavLink href="/universities">Universities</NavLink>
                <NavLink href="/compare">Compare</NavLink>
                <NavLink href="/my-list">My list</NavLink>
                {isAdmin(student.email) && <NavLink href="/admin">Admin</NavLink>}
                <NavLink href="/account">Account</NavLink>
                <form action={signOutAction} className="ml-auto">
                  <button className="text-sm text-slate-600 hover:text-slate-800">Sign out<span className="hidden sm:inline"> ({student.email})</span></button>
                </form>
              </>
            )}
            {!student && (
              <>
                <NavLink href="/universities">Universities</NavLink>
                <NavLink href="/compare">Compare</NavLink>
                <NavLink href="/login">Sign in</NavLink>
              </>
            )}
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
