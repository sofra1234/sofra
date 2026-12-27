"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The dashboard's own navigation.
 *
 * A column on a wide screen and a scrolling row on a narrow one, from a
 * single list — two copies would drift apart the first time a page is
 * added. A client component purely so it can mark the page you are on:
 * what each role may see is decided on the server and arrives here as a
 * finished list.
 *
 * Every item is a large target with a solid block behind the current one.
 * Underlines and tinted text are too quiet for a screen somebody uses at
 * arm's length while doing something else.
 */
export type NavItem = { label: string; href: string };

export function DashboardNav({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="overflow-x-auto lg:overflow-visible">
      <ul className="flex w-max gap-0 lg:w-full lg:flex-col">
        {items.map((item) => {
          // /app matches only itself; every other item matches its subtree,
          // so /app/tables/print still marks "Tables".
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-tap items-center whitespace-nowrap border-s-4 px-5 py-3 text-base transition-colors ${
                  active
                    ? "border-brand-saffron bg-white/10 font-semibold text-brand-ivory"
                    : "border-transparent text-brand-sage hover:bg-white/5 hover:text-brand-ivory"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
