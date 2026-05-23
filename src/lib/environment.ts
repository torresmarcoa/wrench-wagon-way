export type AppEnvironment = "local" | "preview" | "production";

export function getEnvironment(): AppEnvironment {
  if (typeof window === "undefined") return "production";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) {
    return "local";
  }
  if (host.includes("id-preview--") || host.includes("lovableproject.com")) {
    return "preview";
  }
  return "production";
}

export const ENV_LABEL: Record<AppEnvironment, string> = {
  local: "LOCAL",
  preview: "PREVIEW",
  production: "PROD",
};
