import { describe, expect, it } from "vitest";
import { appendParams, buildLink, encodeParamValue, removeParams } from "./utmBuilder";

const settings = {
  baseUrl: "https://www.atlanteplaza.com.br",
  utm: { source: "salesforce", medium: "email", campaign: "%%Emailname_%%" },
};

describe("buildLink", () => {
  it("mantém %%Emailname_%% sem codificar (padrão Pontes)", () => {
    expect(buildLink({ mode: "utm-global", path: "/", utmContent: "site_footer" }, settings)).toBe(
      "https://www.atlanteplaza.com.br/?utm_source=salesforce&utm_medium=email&utm_campaign=%%Emailname_%%&utm_content=site_footer"
    );
  });

  it("usa URL completa no path e junta com & quando já há query", () => {
    const omnibees = "https://book.omnibees.com/hotelresults?c=3020&q=5519&NRooms=1&lang=pt-BR";
    expect(buildLink({ mode: "utm-global", path: omnibees, utmContent: "cta_reserve_agora" }, settings)).toBe(
      `${omnibees}&utm_source=salesforce&utm_medium=email&utm_campaign=%%Emailname_%%&utm_content=cta_reserve_agora`
    );
  });

  it("troca UTMs antigas de um link copiado em vez de duplicar", () => {
    const old = "https://www.ponteshoteis.com.br/?utm_source=x&utm_medium=y&utm_campaign=antiga&utm_content=velho&ref=1";
    expect(buildLink({ mode: "utm-global", path: old, utmContent: "cta_pontes" }, settings)).toBe(
      "https://www.ponteshoteis.com.br/?ref=1&utm_source=salesforce&utm_medium=email&utm_campaign=%%Emailname_%%&utm_content=cta_pontes"
    );
  });

  it("codifica valores comuns e mantém AMPscript inline", () => {
    expect(encodeParamValue("black friday & cia")).toBe("black%20friday%20%26%20cia");
    expect(encodeParamValue("bf_%%=v(@id)=%%")).toBe("bf_%%=v(@id)=%%");
  });

  it("preserva #fragmento e lida com ? no fim", () => {
    expect(appendParams("https://x.com/p#topo", [["a", "1"]])).toBe("https://x.com/p?a=1#topo");
    expect(appendParams("https://x.com/p?", [["a", "1"]])).toBe("https://x.com/p?a=1");
    expect(removeParams("https://x.com/?utm_source=a#f", ["utm_source"])).toBe("https://x.com/#f");
  });

  it("none e custom continuam iguais", () => {
    expect(buildLink({ mode: "none" }, settings)).toBe("#");
    expect(buildLink({ mode: "custom", href: "tel:+558133024446" }, settings)).toBe("tel:+558133024446");
  });
});
