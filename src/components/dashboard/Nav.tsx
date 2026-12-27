"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The dashboard's own navigation.
 *
 * A client component purely so it can mark the page you are on. Everything
 * about what each person is allowed to see is decided on the server and
 * arrives here as a finished list — this never filters by role itself.
 */
export type NavItem = { label: string; href: string };

export function DashboardNav({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="overflow-x-auto border-t border-brand-olive/50">
      <ul className="mx-auto flex w-max max-w-content gap-7 px-gutter py-3 md:w-full">
        {items.map((item) => {
          // /app matches only itself; every other item matches its subtree,
          // so /app/tables/print still highlights "Tables & codes".
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative whitespace-nowrap text-sm transition-colors ${
                  active
                    ? "dash-nav-active font-medium text-brand-ivory"
                    : "text-brand-ivory/65 hover:text-brand-ivory"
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
