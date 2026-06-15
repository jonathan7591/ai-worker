"use client";

import { usePathname } from "next/navigation";

interface SidebarNavItem {
  href: string;
  label: string;
}

export function SidebarNav({ items }: { items: SidebarNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="guild-side-menu">
      {items.map((item, index) => {
        const isActive = item.href.startsWith("#")
          ? index === 0
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <a className={isActive ? "active" : ""} href={item.href} key={item.label}>
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
