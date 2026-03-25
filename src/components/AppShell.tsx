import Link from "next/link";

const nav = [
  { href: "/", label: "Dashboard" },
  { href: "/items", label: "Items" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col md:flex-row">
      <aside className="border-b border-slate-200 bg-white px-4 py-4 md:w-56 md:shrink-0 md:border-b-0 md:border-r md:px-5 md:py-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6">
          <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Wishlist
          </Link>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Personal planner
          </p>
        </div>
        <nav className="flex flex-row gap-2 md:flex-col md:gap-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 bg-slate-50 px-4 py-8 md:px-10 dark:bg-slate-900">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
