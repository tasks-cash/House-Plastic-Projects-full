"use client";

import { CategoryManager } from "@/components/categories/CategoryManager";

export default function DebtCategoriesPage() {
  return (
    <CategoryManager
      apiBase="/api/debt-categories"
      kind="debt"
      titleNamespace="debtCategories"
    />
  );
}