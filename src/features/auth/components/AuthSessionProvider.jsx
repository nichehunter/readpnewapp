"use client";

import useAuthSession from "@/hooks/useAuthSession";

export default function AuthSessionProvider({ children }) {
  useAuthSession();

  return children;
}
