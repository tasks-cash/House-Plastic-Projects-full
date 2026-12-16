"use client";

import { apiGet } from "@/lib/api-client";
import type { MappedEmployee } from "@/lib/mappers";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

interface EmployeePickerProps {
  employees: MappedEmployee[];
  selected: string[];
  onChange: (ids: string[]) => void;
  multiple: boolean;
  excludeUserIds: string[];
}

export function EmployeePicker({
  employees,
  selected,
  onChange,
  multiple,
  excludeUserIds,
}: EmployeePickerProps) {
  const t = useTranslations();
  const available = employees.filter(
    (e) => e.userId && !excludeUserIds.includes(e.userId)
  );
  return (
    <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-zinc-800 p-2 scrollbar-thin">
      {available.length === 0 && (
        <p className="p-3 text-center text-sm text-zinc-500">{t("chat.noAccount")}</p>
      )}
      {available.map((employee) => {
        const isSelected = selected.includes(employee.userId);
        return (
          <button
            key={employee.id}
            type="button"
            onClick={() => {
              if (multiple) {
                onChange(
                  isSelected
                    ? selected.filter((id) => id !== employee.userId)
                    : [...selected, employee.userId]
                );
              } else {
                onChange([employee.userId]);
              }
            }}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-sm transition-colors ${
              isSelected
                ? "bg-emerald-500/15 text-emerald-400"
                : "text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <span className="truncate">{employee.name}</span>
            <span className="text-xs text-zinc-500">{employee.jobTitle}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Employees with application accounts (needed to participate in chat). */
export function useEmployeeList() {
  const [employees, setEmployees] = useState<MappedEmployee[]>([]);
  useEffect(() => {
    apiGet<MappedEmployee[]>("/api/employees")
      .then(setEmployees)
      .catch(() => setEmployees([]));
  }, []);
  return employees;
}