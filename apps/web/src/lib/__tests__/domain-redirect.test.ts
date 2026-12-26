import { describe, expect, it } from "vitest";
import {
  CANONICAL_ORIGIN,
  resolveCanonicalRedirect,
} from "../domain-redirect";

describe("canonical domain 301 redirect rules", () => {
  it("redirects legacy workers.dev domain (HTTP & HTTPS) to https://nusarta.com preserving path and query", () => {
    expect(
      resolveCanonicalRedirect("https://nusarta.nusarta-official.workers.dev/"),
    ).toBe(`${CANONICAL_ORIGIN}/`);
    expect(
      resolveCanonicalRedirect("http://nusarta.nusarta-official.workers.dev/login"),
    ).toBe("https://nusarta.com/login");
    expect(
      resolveCanonicalRedirect("https://nusarta.nusarta-official.workers.dev/about"),
    ).toBe("https://nusarta.com/about");
    expect(
      resolveCanonicalRedirect(
        "https://nusarta.nusarta-official.workers.dev/product?id=123&utm_source=old",
      ),
    ).toBe("https://nusarta.com/product?id=123&utm_source=old");
    expect(
      resolveCanonicalRedirect(
        "https://nusarta.nusarta-official.workers.dev/sitemap.xml",
      ),
    ).toBe("https://nusarta.com/sitemap.xml");
  });

  it("redirects http/https www.nusarta.com to https://nusarta.com preserving path and query", () => {
    expect(resolveCanonicalRedirect("http://www.nusarta.com/")).toBe(
      "https://nusarta.com/",
    );
    expect(resolveCanonicalRedirect("https://www.nusarta.com/")).toBe(
      "https://nusarta.com/",
    );
    expect(
      resolveCanonicalRedirect("https://www.nusarta.com/download?edition=auto"),
    ).toBe("https://nusarta.com/download?edition=auto");
    expect(
      resolveCanonicalRedirect("http://www.nusarta.com/login", {
        host: "www.nusarta.com",
        forwardedProto: "http",
      }),
    ).toBe("https://nusarta.com/login");
  });

  it("redirects plain HTTP on nusarta.com to HTTPS while preserving path and query", () => {
    expect(resolveCanonicalRedirect("http://nusarta.com/")).toBe(
      "https://nusarta.com/",
    );
    expect(
      resolveCanonicalRedirect("https://nusarta.com/app?action=scan", {
        host: "nusarta.com",
        forwardedProto: "http",
      }),
    ).toBe("https://nusarta.com/app?action=scan");
  });

  it("never redirects canonical https://nusarta.com (guarantees zero redirect loops)", () => {
    expect(resolveCanonicalRedirect("https://nusarta.com/")).toBeNull();
    expect(
      resolveCanonicalRedirect("https://nusarta.com/login", {
        host: "nusarta.com",
        forwardedProto: "https",
      }),
    ).toBeNull();
    expect(
      resolveCanonicalRedirect("https://nusarta.com/product?id=123", {
        host: "NUSARTA.COM:443",
        forwardedProto: "https",
      }),
    ).toBeNull();
  });

  it("never redirects local development hosts", () => {
    expect(resolveCanonicalRedirect("http://localhost:3000/")).toBeNull();
    expect(resolveCanonicalRedirect("http://127.0.0.1:3000/login")).toBeNull();
  });
});
