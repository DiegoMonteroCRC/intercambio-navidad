// =============================================================================
// SUPABASE EDGE FUNCTION: pin-auth
// Gestiona el primer acceso (configuración de PIN de 6 dígitos), validación
// de PIN con retardo progresivo, bloqueo temporal y cookies HttpOnly seguras.
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-navidad-session',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface PinAuthRequest {
  action: 'setup_pin' | 'verify_pin' | 'change_pin' | 'admin_reset_pin' | 'logout';
  member_id: string;
  pin?: string;
  new_pin?: string;
  session_token?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Configuración de servidor incompleta.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const body: PinAuthRequest = await req.json();
    const userAgent = req.headers.get('user-agent') ?? 'unknown';

    if (body.action === 'setup_pin') {
      if (!body.pin || !/^[0-9]{6}$/.test(body.pin)) {
        return new Response(
          JSON.stringify({ error: 'El PIN debe contener exactamente 6 dígitos numéricos.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data, error } = await supabaseAdmin.rpc('app_setup_initial_pin', {
        p_member_id: body.member_id,
        p_pin: body.pin,
        p_user_agent: userAgent,
      });

      if (error) {
        return new Response(
          JSON.stringify({ error: error.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const cookieHeader = `navidad_session=${data.session_token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`;

      return new Response(JSON.stringify({ success: true, ...data }), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Set-Cookie': cookieHeader,
        },
      });
    }

    if (body.action === 'verify_pin') {
      if (!body.pin || !/^[0-9]{6}$/.test(body.pin)) {
        return new Response(
          JSON.stringify({ error: 'Formato de PIN inválido.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data, error } = await supabaseAdmin.rpc('app_verify_pin_login', {
        p_member_id: body.member_id,
        p_pin: body.pin,
        p_user_agent: userAgent,
      });

      if (error) {
        return new Response(
          JSON.stringify({ error: error.message }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const headers: Record<string, string> = {
        ...corsHeaders,
        'Content-Type': 'application/json',
      };

      if (data?.success && data?.session_token) {
        headers['Set-Cookie'] =
          `navidad_session=${data.session_token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`;
      }

      return new Response(JSON.stringify(data), {
        status: data?.success ? 200 : 401,
        headers,
      });
    }

    return new Response(
      JSON.stringify({ error: 'Acción no reconocida.' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error interno del servidor.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
