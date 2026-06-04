import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type LoyaltyAccount = {
  user_id: string;
  points_balance: number;
  lifetime_points: number;
  tier: "bronce" | "plata" | "oro";
};

export type LoyaltyTransaction = {
  id: string;
  delta: number;
  kind: "earned" | "redeemed" | "adjustment";
  source: string | null;
  description: string | null;
  created_at: string;
};

export type LoyaltyReward = {
  id: string;
  key: string;
  title: string;
  description: string | null;
  cost_points: number;
  icon: string | null;
};

export function useLoyalty() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id;

  const account = useQuery({
    queryKey: ["loyalty", "account", userId],
    enabled: !!userId,
    queryFn: async (): Promise<LoyaltyAccount> => {
      const { data, error } = await supabase
        .from("loyalty_accounts")
        .select("user_id, points_balance, lifetime_points, tier")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return (
        (data as LoyaltyAccount) ?? {
          user_id: userId!,
          points_balance: 0,
          lifetime_points: 0,
          tier: "bronce",
        }
      );
    },
  });

  const transactions = useQuery({
    queryKey: ["loyalty", "transactions", userId],
    enabled: !!userId,
    queryFn: async (): Promise<LoyaltyTransaction[]> => {
      const { data, error } = await supabase
        .from("loyalty_transactions")
        .select("id, delta, kind, source, description, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as LoyaltyTransaction[];
    },
  });

  const rewards = useQuery({
    queryKey: ["loyalty", "rewards"],
    queryFn: async (): Promise<LoyaltyReward[]> => {
      const { data, error } = await supabase
        .from("loyalty_rewards")
        .select("id, key, title, description, cost_points, icon")
        .eq("active", true)
        .order("cost_points", { ascending: true });
      if (error) throw error;
      return (data ?? []) as LoyaltyReward[];
    },
  });

  const redeem = useMutation({
    mutationFn: async (rewardId: string) => {
      const { data, error } = await supabase.functions.invoke("redeem-loyalty-reward", {
        body: { reward_id: rewardId },
      });
      if (error) throw new Error(error.message);
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as { success: true; balance: number; tier: string };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loyalty", "account", userId] });
      qc.invalidateQueries({ queryKey: ["loyalty", "transactions", userId] });
    },
  });

  return { account, transactions, rewards, redeem };
}

export function nextTierInfo(lifetime: number) {
  if (lifetime >= 1500) return { next: null, needed: 0, progress: 1 };
  if (lifetime >= 500) {
    const needed = 1500 - lifetime;
    return { next: "Oro", needed, progress: (lifetime - 500) / 1000 };
  }
  const needed = 500 - lifetime;
  return { next: "Plata", needed, progress: lifetime / 500 };
}
