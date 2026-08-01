/**
 * googleDrive.js
 *
 * Service responsável por:
 * - Autenticação via Google Identity Services (GIS), fluxo de token client-side
 * - CRUD de projetos (arquivos JSON) numa pasta "EmailBuilder/" no Drive do usuário
 *
 * Escopo usado: https://www.googleapis.com/auth/drive.file
 * (só permite acesso a arquivos criados/abertos pelo próprio app — nunca ao Drive inteiro)
 *
 * Não guarda client secret nenhum: o Client ID é público por design do OAuth para SPAs.
 * O access token fica em memória (variável do módulo), nunca em localStorage.
 */

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPES = "https://www.googleapis.com/auth/drive.file";
const FOLDER_NAME = "EmailBuilder";
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";

// ---- Estado interno do módulo (em memória, nunca persistido) ----
let accessToken = null;
let tokenClient = null;
let appFolderId = null; // cacheado após a primeira busca/criação

// ---------------------------------------------------------------------------
// Autenticação
// ---------------------------------------------------------------------------

/**
 * Carrega o script do Google Identity Services, se ainda não estiver carregado.
 */
function loadGisScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Falha ao carregar o script do Google Identity Services"));
    document.head.appendChild(script);
  });
}

/**
 * Inicializa o cliente de token do GIS. Deve ser chamado uma vez, antes de qualquer
 * chamada à API do Drive (ex: no bootstrap do app, ou dentro do useGoogleAuth).
 */
export async function initGoogleAuth() {
  if (!CLIENT_ID) {
    throw new Error(
      "VITE_GOOGLE_CLIENT_ID não definido. Confira o arquivo .env na raiz do projeto."
    );
  }

  await loadGisScript();

  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: () => {}, // sobrescrito dinamicamente em signIn()
  });
}

/**
 * Tenta obter um token silenciosamente, sem abrir popup — funciona se o
 * navegador já tiver uma sessão Google ativa e o usuário já tiver concedido
 * consentimento antes. Se falhar, quem chamou deve cair para signIn() normal.
 */
export function trySilentSignIn() {
  return new Promise((resolve, reject) => {
    if (!tokenClient) {
      reject(new Error("initGoogleAuth() precisa ser chamado antes de trySilentSignIn()."));
      return;
    }

    tokenClient.callback = (response) => {
      if (response.error) {
        reject(new Error(response.error));
        return;
      }
      accessToken = response.access_token;
      resolve(accessToken);
    };

    // prompt: '' pede o token sem UI; se não houver sessão/consentimento
    // válidos, o callback recebe um erro (ex: "interaction_required").
    tokenClient.requestAccessToken({ prompt: "" });
  });
}

/**
 * Inicia o fluxo de login (abre o popup de consentimento do Google).
 * Resolve com o access token quando o usuário concede acesso.
 */
export function signIn() {
  return new Promise((resolve, reject) => {
    if (!tokenClient) {
      reject(new Error("initGoogleAuth() precisa ser chamado antes de signIn()."));
      return;
    }

    tokenClient.callback = (response) => {
      if (response.error) {
        reject(new Error(`Erro de autenticação: ${response.error}`));
        return;
      }
      accessToken = response.access_token;
      resolve(accessToken);
    };

    tokenClient.requestAccessToken({ prompt: "consent" });
  });
}

/**
 * Revoga o token atual e limpa o estado em memória.
 */
export function signOut() {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  }
  accessToken = null;
  appFolderId = null;
}

export function isSignedIn() {
  return Boolean(accessToken);
}

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

function ensureAuthenticated() {
  if (!accessToken) {
    throw new Error("Usuário não autenticado. Chame signIn() primeiro.");
  }
}

async function driveFetch(url, options = {}) {
  ensureAuthenticated();

  const response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${accessToken}`,
    },
  });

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

  // Não existe ainda: cria a pasta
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

/**
 * Cria um novo projeto no Drive, dentro da pasta EmailBuilder/.
 * @param {object} project - objeto Project (sem driveFileId ainda)
 * @returns {Promise<string>} driveFileId do arquivo criado
 */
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

/**
 * Lista todos os projetos salvos (arquivos na pasta EmailBuilder/).
 * Retorna só metadata leve (id, nome, data de modificação) — não baixa o conteúdo.
 * @returns {Promise<Array<{id: string, name: string, modifiedTime: string}>>}
 */
export async function listProjects() {
  const folderId = await getOrCreateAppFolder();

  const query = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`
  );
  const data = await res.json();
  return data.files || [];
}

/**
 * Carrega o conteúdo completo de um projeto.
 * @param {string} driveFileId
 * @returns {Promise<object>} objeto Project completo
 */
export async function loadProject(driveFileId) {
  const res = await driveFetch(`${DRIVE_API_BASE}/files/${driveFileId}?alt=media`);
  return res.json();
}

/**
 * Sobrescreve o conteúdo de um projeto existente e também atualiza o nome
 * do arquivo no Drive (metadado), já que o upload de mídia sozinho só
 * sobrescreve o conteúdo — o nome do arquivo precisa de uma chamada separada
 * ao endpoint de metadados.
 * @param {string} driveFileId
 * @param {object} project - objeto Project atualizado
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

/**
 * Remove um projeto (move para a lixeira do Drive).
 * @param {string} driveFileId
 */
export async function deleteProject(driveFileId) {
  await driveFetch(`${DRIVE_API_BASE}/files/${driveFileId}`, {
    method: "DELETE",
  });
}