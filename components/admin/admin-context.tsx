"use client";

import { createContext, useContext } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";

type Me = NonNullable<FunctionReturnType<typeof api.admins.me>>;
export type CurrentAdmin = Extract<Me, { admin: unknown }>["admin"];

const AdminContext = createContext<CurrentAdmin | null>(null);

export const AdminProvider = AdminContext.Provider;

/** The signed-in person. Only available inside the dashboard. */
export function useAdmin() {
  const admin = useContext(AdminContext);
  if (!admin) throw new Error("useAdmin must be used inside the dashboard layout");
  return { ...admin, isSuperAdmin: admin.role === "superAdmin" };
}
