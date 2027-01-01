// Trener Gemini dla aplikacji 2027.
// Klucz API trzymamy wyłącznie jako sekret Supabase: GEMINI_API_KEY.
// Nigdy nie wstawiaj prawdziwego klucza do tego pliku ani do kodu strony.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': 'https://twinelabs.me',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Tylko POST.' }, 405);

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Zaloguj się najpierw.' }, 401);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  );
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: 'Sesja wygasła. Zaloguj się jeszcze raz.' }, 401);

  const { prompt } = await req.json().catch(() => ({}));
  if (!prompt || typeof prompt !== 'string' || prompt.length > 12000) {
    return json({ error: 'Brak poprawnego zapytania do trenera.' }, 400);
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'Trener nie jest jeszcze skonfigurowany po stronie serwera.' }, 500);
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';

  const odpowiedz = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Jesteś osobistym trenerem Kuby w aplikacji 2027. Mów po polsku, prosto i luźno, jak ziomek, bez korpo gadania, bez motywacyjnych cytatów i bez wykładów. Bądź konkretny i szczery, ale wspierający. Nie diagnozuj chorób i nie udawaj lekarza. Oceniaj nawyki, jedzenie i trening w kontekście glow upu oraz lepszej rutyny.' }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 900 }
      })
    }
  );
  const dane = await odpowiedz.json().catch(() => ({}));
  if (!odpowiedz.ok) return json({ error: dane?.error?.message || 'Gemini zwróciło błąd.' }, 502);
  const tekst = dane?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('').trim();
  if (!tekst) return json({ error: 'Gemini nie zwróciło tekstu.' }, 502);
  return json({ tekst });
});
