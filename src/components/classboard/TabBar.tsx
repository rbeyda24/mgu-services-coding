import { Link, useRouterState } from "@tanstack/react-router";
import { BarChart3, BookOpen, CalendarDays, Home, ListTodo } from "lucide-react";

import { cn } from "@/lib/utils";

const TABS = [
  { to: "/canvas", label: "Today", icon: Home, exact: true },
  { to: "/canvas/courses", label: "Courses", icon: BookOpen, exact: false },
  { to: "/canvas/assignments", label: "To-do", icon: ListTodo, exact: false },
  { to: "/canvas/calendar", label: "Calendar", icon: CalendarDays, exact: false },
  { to: "/canvas/grades", label: "Grades", icon: BarChart3, exact: false },
] as const;

export function TabBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-[var(--surface)] backdrop-blur-xl backdrop-saturate-150"
    >
      <ul className="mx-auto flex max-w-xl">
        {TABS.map(({ to, label, icon: Icon, exact }) => {
          const active = exact ? pathname === to || pathname === `${to}/` : pathname.startsWith(to);
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10.5px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground active:text-foreground",
                )}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.3 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
