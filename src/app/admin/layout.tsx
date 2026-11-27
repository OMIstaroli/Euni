import Link from "next/link";
import { requireAdmin } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3 rounded-lg bg-brand-soft px-4 py-2 text-sm">
        <span className="font-semibold text-brand">Admin</span>
        <Link href="/admin" className="hover:underline">Universities</Link>
        <span className="ml-auto text-slate-700">Changes show to students immediately.</span>
      </div>
      {children}
    </div>
  );
}
