"use client";

import { MENU_CATEGORIES, type MenuCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

export type CategoryFilter = "Semua" | MenuCategory;

interface CategoryTabsProps {
  activeCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
}

const TABS: CategoryFilter[] = ["Semua", ...MENU_CATEGORIES];

export function CategoryTabs({
  activeCategory,
  onSelectCategory,
}: CategoryTabsProps) {
  return (
    <div className="w-full overflow-x-auto no-scrollbar">
      <div className="flex items-center gap-2 pb-1">
        {TABS.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className={cn(
                "min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0",
                isActive
                  ? "bg-red-600 text-white"
                  : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100"
              )}
            >
              {category}
            </button>
          );
        })}
      </div>
    </div>
  );
}
