import { useEffect } from "react";

interface PageMetaProps {
  title: string;
  description?: string;
  /** Path-only canonical (e.g. "/privacidad"). Defaults to current pathname. */
  canonicalPath?: string;
}

const SITE_URL = "https://wrench-wagon-way.lovable.app";

function setMeta(selector: string, attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  const prev = el.getAttribute("content");
  el.setAttribute("content", content);
  return { el, prev };
}

/**
 * Per-route SEO: sets <title>, description, canonical and og:* tags.
 * Restores previous values on unmount.
 */
export function PageMeta({ title, description, canonicalPath }: PageMetaProps) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title;

    const restores: Array<() => void> = [];

    if (description) {
      const { el, prev } = setMeta('meta[name="description"]', "name", "description", description);
      restores.push(() => prev !== null ? el.setAttribute("content", prev) : el.remove());
      const og = setMeta('meta[property="og:description"]', "property", "og:description", description);
      restores.push(() => og.prev !== null ? og.el.setAttribute("content", og.prev) : og.el.remove());
    }

    const ogt = setMeta('meta[property="og:title"]', "property", "og:title", title);
    restores.push(() => ogt.prev !== null ? ogt.el.setAttribute("content", ogt.prev) : ogt.el.remove());

    const path = canonicalPath ?? window.location.pathname;
    const url = `${SITE_URL}${path}`;
    const ogu = setMeta('meta[property="og:url"]', "property", "og:url", url);
    restores.push(() => ogu.prev !== null ? ogu.el.setAttribute("content", ogu.prev) : ogu.el.remove());

    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const prevHref = link?.getAttribute("href") ?? null;
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", url);
    restores.push(() => {
      if (prevHref !== null) link!.setAttribute("href", prevHref);
      else link!.remove();
    });

    return () => {
      document.title = prevTitle;
      restores.forEach((r) => r());
    };
  }, [title, description, canonicalPath]);

  return null;
}
