import { useState, useEffect, useCallback } from "react";
import {
  initGoogleAuth,
  signIn as driveSignIn,
  signOut as driveSignOut,
  isSignedIn as driveIsSignedIn,
  trySilentSignIn,
} from "../services/googleDrive";

/**
 * useGoogleAuth
 *
 * Hook responsável por expor o estado de autenticação do Google Drive para a UI.
 * Inicializa o GIS automaticamente ao montar, e expõe login/logout.
 *
 * Estados possíveis:
 * - status: "initializing" | "ready" | "signing-in" | "signed-in" | "error"
 */
export function useGoogleAuth() {
  const [status, setStatus] = useState("initializing");
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        await initGoogleAuth();
        if (cancelled) return;

        // Tenta reautenticar silenciosamente (sem popup) antes de pedir
        // para o usuário clicar em "Entrar". Se falhar, cai no estado
        // "ready" normal e o usuário precisa clicar manualmente.
        try {
          await trySilentSignIn();
          if (cancelled) return;
          setStatus("signed-in");
          return;
        } catch {
          // Sem sessão válida ainda — segue fluxo normal, sem tratar como erro.
        }

        setStatus("ready");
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

  const signIn = useCallback(async () => {
    setStatus("signing-in");
    setError(null);
    try {
      await driveSignIn();
      setStatus("signed-in");
    } catch (err) {
      setError(err.message);
      setStatus("ready"); // volta pro estado "ready" pra permitir tentar de novo
    }
  }, []);

  const signOut = useCallback(() => {
    driveSignOut();
    setStatus("ready");
  }, []);

  return {
    status,
    error,
    isSignedIn: status === "signed-in" && driveIsSignedIn(),
    isLoading: status === "initializing" || status === "signing-in",
    signIn,
    signOut,
  };
}