"use client";

import { CategoryManager } from "@/components/categories/CategoryManager";

export default function ExpenseCategoriesPage() {
  return (
    <CategoryManager
      apiBase="/api/expense-categories"
      kind="expense"
      titleNamespace="expenseCategories"
    />
  );
}