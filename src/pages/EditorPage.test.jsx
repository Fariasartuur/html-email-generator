import { it, expect, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import EditorPage from "./EditorPage";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it("renderiza, abre modais e adiciona grupo", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  await act(async () => root.render(<EditorPage />));
  const click = async (text) => {
    const btn = [...div.querySelectorAll("button")].find((b) => b.textContent.includes(text));
    expect(btn, text).toBeTruthy();
    await act(async () => btn.click());
  };
  await click("Colar URLs");
  expect(div.textContent).toContain("Colar URLs em lote");
  await click("×");
  await click("Grupo de imagens");
  expect(div.textContent).toContain("Automático (soma das imagens");
  await click("⚙️");
  await click("Perfis de cliente");
  expect(div.textContent).toContain("Nenhum perfil ainda");
  await click("×");
  await click("Novo projeto");
  expect(div.textContent).toContain("Perfil de cliente");
  await click("Criar projeto");
  expect(div.textContent).toContain("Sem perfil");
  expect(div.textContent).toContain("Seu e-mail está vazio");
});
