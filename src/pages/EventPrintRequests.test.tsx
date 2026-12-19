import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import EventPrintRequests from "./EventPrintRequests";
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/lib/eventIntakeUpload", () => ({ heicToJpeg: vi.fn(), imageType: vi.fn(), isHeicFile: vi.fn(), uploadWithProgress: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("unreserved Blueprint preview", () => {
  it("never fetches private guest information", () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EventPrintRequests preview /></MemoryRouter></QueryClientProvider>);
    expect(invoke).not.toHaveBeenCalled();
  });
  it("allows viewing but not answers, uploads or submission", () => {
    const { container } = render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EventPrintRequests preview /></MemoryRouter></QueryClientProvider>);
    const fields = container.querySelector("fieldset")!;
    expect(fields.disabled).toBe(true);
    expect(fields.querySelectorAll("input,textarea,select").length).toBeGreaterThan(8);
    expect(container.querySelector('button[type="submit"]')).toBeNull();
    expect(screen.getByRole("link", { name: "Reserve your place" }).getAttribute("href")).toBe("/events/the-2027-blueprint");
  });
});
