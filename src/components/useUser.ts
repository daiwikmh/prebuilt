"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getRepo, type User } from "@/lib/supabase";

export const useUser = (redirect = true) => {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    getRepo()
      .getUser()
      .then((u) => {
        setUser(u);
        setLoading(false);
        if (!u && redirect) router.replace("/login");
      });
  }, [router, redirect]);
  return { user, loading };
};
