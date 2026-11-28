import Link from "next/link";
import { type ReactNode } from "react";

export function Panel({
  title,
  closeHref,
  children,
}: {
  title: string;
  closeHref: string;
  children: ReactNode;
}) {
  return (
    <aside className="w-full rounded-md border border-slate-200 bg-white p-5 shadow-sm lg:w-96 lg:shrink-0">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
        <Link
          href={closeHref}
          aria-label="Cerrar panel"
          className="rounded px-2 text-xl leading-none text-slate-500 hover:bg-slate-50 hover:text-slate-700"
        >
          ×
        </Link>
      </div>
      {children}
    </aside>
  );
}
