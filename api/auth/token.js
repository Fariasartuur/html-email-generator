/**
 * api/auth/token.js
 *
 * Serverless Function da Vercel. Única responsabilidade: falar com o Google
 * usando o client secret (que nunca pode ficar no frontend) para:
 *
 * - grant_type=authorization_code: trocar o "code" (recebido no fluxo OAuth
 *   Authorization Code do frontend) por um access_token + refresh_token,
 *   na primeira vez que o usuário faz login.
 * - grant_type=refresh_token: trocar um refresh_token já existente por um
 *   novo access_token, quando o anterior expira (~1h).
 *
 * O client secret fica só nas env vars da Vercel (GOOGLE_CLIENT_ID /
 * GOOGLE_CLIENT_SECRET), nunca é exposto ao navegador.
 */

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido. Use POST." });
    return;
  }

  const { grant_type, code, redirect_uri, refresh_token } = req.body || {};

  if (grant_type !== "authorization_code" && grant_type !== "refresh_token") {
    res.status(400).json({ error: "grant_type inválido. Use 'authorization_code' ou 'refresh_token'." });
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    res.status(500).json({ error: "Configuração do servidor incompleta (client id/secret ausentes)." });
    return;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type,
  });

  if (grant_type === "authorization_code") {
    if (!code || !redirect_uri) {
      res.status(400).json({ error: "code e redirect_uri são obrigatórios para authorization_code." });
      return;
    }
    params.set("code", code);
    params.set("redirect_uri", redirect_uri);
  } else {
    if (!refresh_token) {
      res.status(400).json({ error: "refresh_token é obrigatório para grant_type=refresh_token." });
      return;
    }
    params.set("refresh_token", refresh_token);
  }

  try {
    const googleRes = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const data = await googleRes.json();

    if (!googleRes.ok) {
      res.status(googleRes.status).json(data);
      return;
    }

    // Repassa ao frontend apenas o necessário. No fluxo authorization_code,
    // o Google devolve access_token + refresh_token (só na primeira vez) +
    // expires_in. No refresh, devolve só um novo access_token + expires_in.
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: "Falha ao comunicar com o Google.", details: err.message });
  }
}