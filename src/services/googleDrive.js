/**
 * googleDrive.js
 *
 * Service responsável por:
 * - Autenticação via Google OAuth Authorization Code flow (redireciona para
 *   o Google, volta com um "code", troca por tokens via a serverless function
 *   /api/auth/token — necessária porque essa troca exige o client secret,
 *   que nunca pode ficar no frontend).
 * - CRUD de projetos (arquivos JSON) numa pasta "EmailBuilder/" no Drive do usuário.
 *
 * Escopo usado: https://www.googleapis.com/auth/drive.file
 * (só permite acesso a arquivos criados/abertos pelo próprio app — nunca ao Drive inteiro)
 *
 * Persistência da sessão: o refresh_token é guardado em localStorage (não é
 * mais um segredo perigoso sozinho — só funciona combinado com o client
 * secret, que fica só no servidor). O access_token de curta duração (~1h)
 * fica só em memória, e é renovado automaticamente via refresh_token quando
 * expira ou quando uma chamada ao Drive retorna 401.
 */

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPES = "https://www.googleapis.com/auth/drive.file";
const FOLDER_NAME = "EmailBuilder";
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "/api/auth/token";
const REFRESH_TOKEN_STORAGE_KEY = "emailbuilder_google_refresh_token";

// ---- Estado interno do módulo ----
let accessToken = null; // em memória, nunca persistido
let accessTokenExpiresAt = 0; // timestamp (ms) de quando o access token expira
let appFolderId = null; // cacheado após a primeira busca/criação

// ---------------------------------------------------------------------------
// Autenticação
// ---------------------------------------------------------------------------

function getRedirectUri() {
  // Sempre a raiz do app — o front trata o retorno do OAuth lendo o
  // parâmetro "code" da URL assim que a página carrega (ver initGoogleAuth).
  return window.location.origin;
}

/**
 * Redireciona o navegador para a tela de consentimento do Google.
 * Ao autorizar, o Google redireciona de volta para getRedirectUri() com
 * um parâmetro "?code=..." na URL, tratado por initGoogleAuth().
 */
export function signIn() {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: getRedirectUri(),
    response_type: "code",
    scope: SCOPES,
    access_type: "offline", // necessário para receber refresh_token
    prompt: "consent", // força tela de consentimento, garantindo refresh_token mesmo em logins repetidos
  });

  window.location.href = `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

/**
 * Deve ser chamado uma vez, no bootstrap do app (ex: dentro do useGoogleAuth).
 * Verifica se a URL atual contém um "?code=" (retorno do fluxo de login) e,
 * se sim, troca por tokens e limpa o "code" da URL. Também tenta restaurar
 * a sessão a partir de um refresh_token salvo, se existir.
 *
 * @returns {Promise<boolean>} true se o usuário está autenticado ao final
 */
export async function initGoogleAuth() {
  if (!CLIENT_ID) {
    throw new Error(
      "VITE_GOOGLE_CLIENT_ID não definido. Confira o arquivo .env na raiz do projeto."
    );
  }

  const urlParams = new URLSearchParams(window.location.search);
  const code = urlParams.get("code");

  if (code) {
    await exchangeCodeForTokens(code);
    // Remove o "code" da URL sem recarregar a página
    urlParams.delete("code");
    urlParams.delete("scope");
    const newUrl =
      window.location.pathname +
      (urlParams.toString() ? `?${urlParams.toString()}` : "");
    window.history.replaceState({}, "", newUrl);
    return true;
  }

  // Sem "code" na URL: tenta restaurar sessão a partir do refresh_token salvo
  const savedRefreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  if (savedRefreshToken) {
    try {
      await refreshAccessToken(savedRefreshToken);
      return true;
    } catch {
      // refresh_token inválido/expirado/revogado: limpa e exige novo login
      localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
      return false;
    }
  }

  return false;
}

async function exchangeCodeForTokens(code) {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      code,
      redirect_uri: getRedirectUri(),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || "Falha ao autenticar com o Google.");
  }

  applyTokenResponse(data);

  if (data.refresh_token) {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, data.refresh_token);
  }
}

async function refreshAccessToken(refreshToken) {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || "Falha ao renovar a sessão.");
  }

  applyTokenResponse(data);
}

function applyTokenResponse(data) {
  accessToken = data.access_token;
  // expires_in vem em segundos; guarda com uma margem de segurança de 60s
  accessTokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
}

/**
 * Garante que existe um access_token válido antes de uma chamada ao Drive,
 * renovando via refresh_token automaticamente se necessário.
 */
async function ensureValidAccessToken() {
  if (accessToken && Date.now() < accessTokenExpiresAt) {
    return;
  }

  const savedRefreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  if (!savedRefreshToken) {
    throw new Error("Usuário não autenticado. Chame signIn() primeiro.");
  }

  await refreshAccessToken(savedRefreshToken);
}

export function signOut() {
  accessToken = null;
  accessTokenExpiresAt = 0;
  appFolderId = null;
  localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
}

export function isSignedIn() {
  return Boolean(accessToken) || Boolean(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY));
}

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

async function driveFetch(url, options = {}) {
  await ensureValidAccessToken();

  const response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    // Access token pode ter expirado entre a checagem e o uso (raro, mas
    // possível). Tenta renovar uma vez e refaz a chamada.
    const savedRefreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    if (savedRefreshToken) {
      await refreshAccessToken(savedRefreshToken);
      return driveFetch(url, options);
    }
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Erro na chamada ao Google Drive (${response.status}): ${errorBody || response.statusText}`
    );
  }

  return response;
}

/**
 * Busca a pasta "EmailBuilder/" na raiz do Drive do usuário.
 * Se não existir, cria. Resultado é cacheado em memória (appFolderId).
 */
async function getOrCreateAppFolder() {
  if (appFolderId) return appFolderId;

  const query = encodeURIComponent(
    `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name)`
  );
  const searchData = await searchRes.json();

  if (searchData.files && searchData.files.length > 0) {
    appFolderId = searchData.files[0].id;
    return appFolderId;
  }

  const createRes = await driveFetch(`${DRIVE_API_BASE}/files`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });
  const createData = await createRes.json();
  appFolderId = createData.id;
  return appFolderId;
}

// ---------------------------------------------------------------------------
// CRUD de projetos
// ---------------------------------------------------------------------------

export async function createProject(project) {
  const folderId = await getOrCreateAppFolder();

  const metadata = {
    name: `${project.name || "Untitled"}.json`,
    mimeType: "application/json",
    parents: [folderId],
  };

  const boundary = "-------emailbuilder-boundary";
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(project)}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id`,
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    }
  );

  const data = await res.json();
  return data.id;
}

export async function listProjects() {
  const folderId = await getOrCreateAppFolder();

  const query = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`
  );
  const data = await res.json();
  return data.files || [];
}

export async function loadProject(driveFileId) {
  const res = await driveFetch(`${DRIVE_API_BASE}/files/${driveFileId}?alt=media`);
  return res.json();
}

/**
 * Sobrescreve o conteúdo de um projeto existente e também atualiza o nome
 * do arquivo no Drive (metadado) — o upload de mídia sozinho só sobrescreve
 * o conteúdo, o nome do arquivo precisa de uma chamada separada.
 */
export async function updateProject(driveFileId, project) {
  await driveFetch(`${DRIVE_UPLOAD_BASE}/files/${driveFileId}?uploadType=media`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(project),
  });

  await driveFetch(`${DRIVE_API_BASE}/files/${driveFileId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: `${project.name || "Untitled"}.json` }),
  });
}

export async function deleteProject(driveFileId) {
  await driveFetch(`${DRIVE_API_BASE}/files/${driveFileId}`, {
    method: "DELETE",
  });
}