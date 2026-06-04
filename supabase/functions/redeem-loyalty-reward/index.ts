import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const userId = claimsData.claims.sub as string;

    const body = await req.json().catch(() => ({}));
    const rewardId = body?.reward_id;
    if (!rewardId || typeof rewardId !== 'string') {
      return new Response(JSON.stringify({ error: 'reward_id requerido' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: reward, error: rErr } = await admin
      .from('loyalty_rewards')
      .select('id,title,cost_points,active')
      .eq('id', rewardId)
      .maybeSingle();
    if (rErr || !reward || !reward.active) {
      return new Response(JSON.stringify({ error: 'Recompensa no disponible' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Ensure account
    await admin.from('loyalty_accounts').upsert({ user_id: userId }, { onConflict: 'user_id' });
    const { data: account } = await admin
      .from('loyalty_accounts').select('points_balance').eq('user_id', userId).maybeSingle();

    if (!account || account.points_balance < reward.cost_points) {
      return new Response(JSON.stringify({ error: 'Puntos insuficientes' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { error: txErr } = await admin.from('loyalty_transactions').insert({
      user_id: userId,
      delta: -reward.cost_points,
      kind: 'redeemed',
      source: 'reward',
      reward_id: reward.id,
      description: `Canje: ${reward.title}`,
    });
    if (txErr) throw txErr;

    const { error: redErr } = await admin.from('loyalty_redemptions').insert({
      user_id: userId,
      reward_id: reward.id,
      points_spent: reward.cost_points,
      status: 'pending',
    });
    if (redErr) throw redErr;

    const { data: updated } = await admin
      .from('loyalty_accounts').select('points_balance,tier').eq('user_id', userId).maybeSingle();

    return new Response(JSON.stringify({ success: true, balance: updated?.points_balance ?? 0, tier: updated?.tier ?? 'bronce' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('redeem-loyalty-reward error', e);
    return new Response(JSON.stringify({ error: (e as Error).message ?? 'Error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
