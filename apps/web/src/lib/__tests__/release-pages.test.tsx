import type { ReactNode } from "react";
import { render, screen, within, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getGithubReleaseCatalog,
  getGithubTestRelease,
  getGithubTestReleaseHistory,
  normalizeReleases,
} from "../github-releases";
import { releaseFixture } from "./release-fixtures";
import DownloadPage from "@/app/download/page";
import ReleasesPage from "@/app/releases/page";

vi.mock("@/lib/github-releases", async (original) => ({
  ...await original<typeof import("../github-releases")>(),
  getGithubReleaseCatalog: vi.fn(),
  getGithubTestRelease: vi.fn().mockResolvedValue(null),
  getGithubTestReleaseHistory: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/components/Reveal", () => ({Reveal: ({children}: {children: ReactNode}) => <div>{children}</div>}));
vi.mock("@/components/PhoneMockup", () => ({PhoneMockup: () => <div />}));
afterEach(() => {
  cleanup();
  vi.mocked(getGithubTestRelease).mockResolvedValue(null);
  vi.mocked(getGithubTestReleaseHistory).mockResolvedValue([]);
});

describe("release pages", () => {
  it("renders only the latest release and locks older legacy releases on download", async () => {
    const releases = normalizeReleases([releaseFixture("v1.0.3"), releaseFixture("v1.0.2"), releaseFixture("v1.0.1")]);
    vi.mocked(getGithubReleaseCatalog).mockResolvedValue({status: "ready", releases});
    render(await DownloadPage());
    expect(screen.getByText("Versi 1.0.3")).toBeInTheDocument();
    expect(screen.getByText("50 MB")).toBeInTheDocument();
    expect(screen.getAllByText("9 September 2026").length).toBeGreaterThan(0);
    expect(screen.getByRole("img", {name: "Logo resmi NUSARTA"})).toHaveAttribute("src", expect.stringContaining("nusarta02.png"));
    expect(screen.getByRole("link", {name: "Download APK Input Manual"})).toHaveAttribute("href", releases[0].apkUrl);
    const history = screen.getByRole("region", {name: "Versi Lama Dikunci"});
    expect(within(history).queryByRole("link")).not.toBeInTheDocument();
    expect(within(history).getByText(/2 versi lama terkunci/i)).toBeInTheDocument();
    expect(within(history).getAllByText(/Maaf, developer tidak mengizinkan untuk mendownload versi ini/i).length).toBeGreaterThanOrEqual(3);
  });
  it("renders only the latest active release on releases page and locks older versions", async () => {
    const releases = normalizeReleases([releaseFixture("v1.0.3"), releaseFixture("v1.0.2")]);
    vi.mocked(getGithubReleaseCatalog).mockResolvedValue({status: "ready", releases});
    render(await ReleasesPage());
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getAllByText("Versi terkini")).toHaveLength(1);
    expect(screen.getAllByText("a".repeat(64))).toHaveLength(1);
    expect(screen.queryByRole("link", {name: "Download APK v1.0.2"})).not.toBeInTheDocument();
    expect(screen.getByText(/Versi Lama Dikunci \(1 rilis\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Maaf, developer tidak mengizinkan untuk mendownload versi ini/i).length).toBeGreaterThanOrEqual(2);
  });
  it("shows only the 2 latest editions (Manual Input + Auto-Input) and locks older test releases", async () => {
    const latestManual = {
      tag: "test-v2.3.0", version: "v2.3.0", apkName: "NUSARTA.apk",
      title: "NUSARTA v2.3.0", publishedAt: "2026-12-13T09:00:01Z",
      apkUrl: "https://github.com/Rons26-cloud/nusarta/releases/download/test-v2.3.0/NUSARTA.apk", apkSize: 178723355,
    };
    const latestAuto = {
      tag: "test-v2.2.1", version: "v2.2.1", apkName: "NUSARTA.apk",
      title: "NUSARTA v2.2.1", publishedAt: "2026-12-13T07:01:05Z",
      apkUrl: "https://github.com/Rons26-cloud/nusarta/releases/download/test-v2.2.1/NUSARTA.apk", apkSize: 178725943,
    };
    const oldLegacy = {
      tag: "test-v2.1.0", version: "v2.1.0", apkName: "NUSARTA.apk",
      title: "NUSARTA v2.1.0", publishedAt: "2026-12-13T05:36:34Z",
      apkUrl: "https://github.com/Rons26-cloud/nusarta/releases/download/test-v2.1.0/NUSARTA.apk", apkSize: 178716643,
    };
    vi.mocked(getGithubReleaseCatalog).mockResolvedValue({status: "ready", releases: []});
    vi.mocked(getGithubTestRelease).mockResolvedValue(latestManual);
    vi.mocked(getGithubTestReleaseHistory).mockResolvedValue([latestManual, latestAuto, oldLegacy]);
    render(await DownloadPage());
    const manualBtn = screen.getByRole("link", {name: "Download APK Input Manual"});
    const autoBtn = screen.getByRole("link", {name: "Download APK Auto-Input (v2.2.1)"});
    expect(manualBtn).toHaveAttribute("href", latestManual.apkUrl);
    expect(autoBtn).toHaveAttribute("href", latestAuto.apkUrl);
    expect(screen.queryByRole("link", {name: /v2\.1\.0/i})).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", {name: /Versi Pengujian/i})).not.toBeInTheDocument();
  });
  it.each(["ready", "unavailable"] as const)("has safe %s state with no invented APK links", async (status) => {
    vi.stubEnv("NEXT_PUBLIC_DOWNLOAD_URL", "/downloads/NUSARTA.apk");
    vi.mocked(getGithubReleaseCatalog).mockResolvedValue({status, releases: []});
    const {container} = render(await DownloadPage());
    expect(screen.getByRole("status")).toHaveTextContent(status === "unavailable" ? "belum dapat diperbarui" : "Belum ada rilis stabil");
    expect(container.querySelector('a[href$="/NUSARTA.apk"]')).toBeNull();
    expect(screen.queryByText("Versi 1.0.0")).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
  it("renders safely with invalid release input filtered out", async () => {
    vi.mocked(getGithubReleaseCatalog).mockResolvedValue({status: "ready", releases: normalizeReleases([null, {}, releaseFixture("v1.0.0", {body: {bad: true}, name: []})])});
    render(await ReleasesPage());
    expect(screen.getByText("Belum ada rilis stabil dengan APK yang tersedia.")).toBeInTheDocument();
  });
});
