
export function buildLink(link, projectSettings) {
  if (!link || link.mode === "none") {
    return "#";
  }

  if (link.mode === "custom") {
    return link.href || "#";
  }

  // mode === "utm-global"
  const { baseUrl, utm } = projectSettings;
  const path = link.path || "";
  const url = `${baseUrl || ""}${path}`;

  const params = new URLSearchParams();
  if (utm?.source) params.set("utm_source", utm.source);
  if (utm?.medium) params.set("utm_medium", utm.medium);
  if (utm?.campaign) params.set("utm_campaign", utm.campaign);
  if (link.utmContent) params.set("utm_content", link.utmContent);

  const query = params.toString();
  return query ? `${url}?${query}` : url;
}