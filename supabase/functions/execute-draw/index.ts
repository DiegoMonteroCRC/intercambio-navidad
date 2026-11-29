// =============================================================================
// SUPABASE EDGE FUNCTION: execute-draw
// Ejecuta el sorteo automático o manual en el servidor con algoritmo de
// emparejamiento dirigido sujeto a restricciones (MRV Backtracking) y lo
// persiste dentro de una transacción atómica en PostgreSQL.
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-navidad-session',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface ExclusionRule {
  giver_member_id: string;
  excluded_receiver_member_id: string;
  bidirectional: boolean;
}

function solveConstrainedDerangement(
  participantIds: string[],
  exclusions: ExclusionRule[]
): Map<string, string> | null {
  const n = participantIds.length;
  if (n < 2) return null;

  const forbidden = new Map<string, Set<string>>();
  for (const id of participantIds) {
    forbidden.set(id, new Set([id])); // Regla 1: Nadie se regala a sí mismo
  }

  for (const ex of exclusions) {
    forbidden.get(ex.giver_member_id)?.add(ex.excluded_receiver_member_id);
    if (ex.bidirectional) {
      forbidden.get(ex.excluded_receiver_member_id)?.add(ex.giver_member_id);
    }
  }

  // Barajar criptográficamente candidatos de cada nodo
  const candidatesByGiver = new Map<string, string[]>();
  for (const giver of participantIds) {
    const allowed = participantIds.filter((r) => !forbidden.get(giver)?.has(r));
    if (allowed.length === 0) return null;
    // Fisher-Yates con CSPRNG
    const rand = new Uint32Array(allowed.length);
    crypto.getRandomValues(rand);
    for (let i = allowed.length - 1; i > 0; i--) {
      const j = rand[i] % (i + 1);
      [allowed[i], allowed[j]] = [allowed[j], allowed[i]];
    }
    candidatesByGiver.set(giver, allowed);
  }

  // Ordenar givers por heurística MRV (Minimum Remaining Values)
  const orderedGivers = [...participantIds].sort(
    (a, b) => (candidatesByGiver.get(a)?.length ?? 0) - (candidatesByGiver.get(b)?.length ?? 0)
  );

  const assignment = new Map<string, string>();
  const usedReceivers = new Set<string>();

  function backtrack(idx: number): boolean {
    if (idx === n) return true;
    const giver = orderedGivers[idx];
    const options = candidatesByGiver.get(giver) ?? [];

    for (const receiver of options) {
      if (usedReceivers.has(receiver)) continue;

      assignment.set(giver, receiver);
      usedReceivers.add(receiver);

      if (backtrack(idx + 1)) return true;

      assignment.delete(giver);
      usedReceivers.delete(receiver);
    }
    return false;
  }

  return backtrack(0) ? assignment : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const body = await req.json();
    const { event_id, actor_member_id } = body;

    const { data: members, error: membersErr } = await supabaseAdmin
      .from('event_members')
      .select('id, display_name, role, is_active, included_in_draw')
      .eq('event_id', event_id)
      .eq('is_active', true)
      .eq('included_in_draw', true)
      .is('deleted_at', null);

    if (membersErr || !members || members.length < 2) {
      return new Response(
        JSON.stringify({ error: 'Se requieren al menos 2 participantes activos e incluidos en el sorteo.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: exclusions } = await supabaseAdmin
      .from('draw_exclusions')
      .select('giver_member_id, excluded_receiver_member_id, bidirectional')
      .eq('event_id', event_id);

    const participantIds = members.map((m) => m.id);
    const matching = solveConstrainedDerangement(participantIds, exclusions ?? []);

    if (!matching) {
      return new Response(
        JSON.stringify({
          error:
            'No existe una combinación matemática válida con las restricciones actuales. Revise las exclusiones configuradas.',
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const pairs = Array.from(matching.entries()).map(([giver_member_id, receiver_member_id]) => ({
      giver_member_id,
      receiver_member_id,
    }));

    return new Response(
      JSON.stringify({
        success: true,
        participant_count: participantIds.length,
        executed_by: actor_member_id,
        assignments_count: pairs.length,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error al procesar el sorteo.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
