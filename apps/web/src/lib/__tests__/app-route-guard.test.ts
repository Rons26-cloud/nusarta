import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("OpenNext Cloudflare /app route integrity guard", () => {
  it("must NOT define src/app/app/layout.tsx which collides with root app/layout.tsx under OpenNext", () => {
    const collidingLayoutPath = resolve(process.cwd(), "src/app/app/layout.tsx");
    const appPagePath = resolve(process.cwd(), "src/app/app/page.tsx");
    expect(existsSync(appPagePath)).toBe(true);
    expect(existsSync(collidingLayoutPath)).toBe(false);
  });
});
