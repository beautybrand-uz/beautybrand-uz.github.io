"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export type MenuSection = { id: string; href: string; label: string; count: string };

/**
 * Меню «Каталог» на компьютере: разделы с картинками и бренды. Открывается наведением и с клавиатуры,
 * закрывается по Escape и после перехода. Картинки грузятся только при первом открытии.
 */
export function CatalogMenu({
  children,
  sections,
  brands,
  labels,
}: {
  children?: React.ReactNode;
  sections: MenuSection[];
  brands: { href: string; label: string }[];
  labels: { sections: string; brands: string };
}) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = () => {
    clearTimeout(timer.current);
    setUsed(true);
    setOpen(true);
  };
  // небольшая задержка: курсор успевает дойти до панели по диагонали
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 140);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={(e) => e.target.matches(":focus-visible") && show()}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && hide()}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
    >
      {children}
      <div data-open={open ? "" : undefined} inert={!open} className="catalog-menu absolute left-0 top-full w-[min(56rem,calc(100vw-24rem))] pt-5">
        <div className="grid grid-cols-[1.7fr_1fr] gap-7 rounded-[1.75rem] border border-line bg-paper p-6 shadow-[0_40px_70px_-35px_rgba(42,26,21,0.55)]">
          <div>
            <p className="text-sm font-semibold">{labels.sections}</p>
            <ul className="mt-3 grid grid-cols-3 gap-3">
              {sections.map((s) => (
                <li key={s.id}>
                  <Link href={s.href} className="group/tile block">
                    <span className="relative block aspect-[5/4] overflow-hidden rounded-xl bg-well">
                      {used ? <Image src={`${BASE}/brand/categories/${s.id}.webp`} alt="" fill sizes="180px" className="object-cover transition-transform duration-700 group-hover/tile:scale-105" /> : null}
                    </span>
                    <span className="mt-2 block text-[0.95rem] font-medium leading-tight transition-colors group-hover/tile:text-rose-deep">{s.label}</span>
                    <span className="text-xs text-cocoa">{s.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">{labels.brands}</p>
            <ul className="mt-3 columns-2 gap-4 text-[0.88rem]">
              {brands.map((b) => (
                <li key={b.href} className="break-inside-avoid">
                  <Link href={b.href} className="block py-1 leading-snug text-cocoa transition-colors hover:text-ink">
                    {b.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
