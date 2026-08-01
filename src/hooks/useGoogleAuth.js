import { useState, useEffect, useCallback } from "react";
import {
  initGoogleAuth,
  signIn as driveSignIn,
  signOut as driveSignOut,
  isSignedIn as driveIsSignedIn,
} from "../services/googleDrive";

/**
 * useGoogleAuth
 *
 * Hook responsável por expor o estado de autenticação do Google Drive para a UI.
 *
 * No bootstrap, initGoogleAuth() cuida de dois casos:
 * - Se a URL tiver "?code=" (retorno do redirect do Google), troca por tokens.
 * - Senão, tenta restaurar a sessão a partir do refresh_token salvo em localStorage.
 *
 * signIn() redireciona a página inteira para o Google (não é mais um popup).
 */
export function useGoogleAuth() {
  const [status, setStatus] = useState("initializing"); // initializing | ready | signed-in | error
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const signedIn = await initGoogleAuth();
        if (cancelled) return;
        setStatus(signedIn ? "signed-in" : "ready");
      } catch (err) {
        if (cancelled) return;
        setError(err.message);
        setStatus("error");
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(() => {
    // Redireciona a página inteira — não retorna nada, o fluxo continua
    // após o redirect de volta do Google (tratado no próximo mount do app).
    driveSignIn();
  }, []);

  const signOut = useCallback(() => {
    driveSignOut();
    setStatus("ready");
  }, []);

  return {
    status,
    error,
    isSignedIn: status === "signed-in" && driveIsSignedIn(),
    isLoading: status === "initializing",
    signIn,
    signOut,
  };
}