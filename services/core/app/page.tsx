"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../src/lib/auth-context";

export default function HomePage() {
  const router = useRouter();
  const { token, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (token) {
        router.replace("/jobs");
      } else {
        router.replace("/login");
      }
    }
  }, [token, isLoading, router]);

  return null;
}
