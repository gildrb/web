// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { copyEmail } from "./clipboard.ts";
import { email } from "./site.ts";

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="status" role="status" aria-live="polite"></div>';
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

test("copying the email writes the address and announces success", async () => {
  await navigator.clipboard.writeText("previous clipboard content");
  expect(await copyEmail()).toBe(true);
  expect(await navigator.clipboard.readText()).toBe(email);
  expect(document.getElementById("status")?.textContent).toBe("Email copied to clipboard");
  await vi.advanceTimersByTimeAsync(1000);
  expect(document.getElementById("status")?.textContent).toBe("");
});

test("a denied clipboard write preserves its contents and announces failure", async () => {
  await navigator.clipboard.writeText("previous clipboard content");
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
    new DOMException("Clipboard access denied", "NotAllowedError"),
  );
  expect(await copyEmail()).toBe(false);
  expect(await navigator.clipboard.readText()).toBe("previous clipboard content");
  expect(document.getElementById("status")?.textContent).toBe("Email could not be copied");
});
