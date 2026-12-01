import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { oasisProfileKey } from "./oasis-profile-storage";
import { restoreOasisProfile } from "./oasis-profile";
import { blankCharacter, readCharacter, saveCharacter } from "./character";
import { readClass, saveClass } from "./oasis-classes";

const data = new Map<string, string>();
const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) };
const wallet = (address: string) => storage.setItem("bitmap.wallet.session", JSON.stringify({ ordinalsAddress: address }));
beforeEach(() => {
  data.clear();
  vi.stubGlobal("window", { localStorage: storage, dispatchEvent: () => true });
  vi.stubGlobal("CustomEvent", class { constructor(public type: string, public detail: unknown) {} });
});
afterEach(() => vi.unstubAllGlobals());

describe("Oasis returning characters", () => {
  it("loads a completed wallet character immediately and restores its calling", () => {
    wallet("wallet-A");
    saveCharacter({ ...blankCharacter(), name: "Alice", calling: "builder", avatarSkin: "skin-A" });
    expect(restoreOasisProfile()).toBe(true);
    expect(readClass()).toBe("builder");
    expect(readCharacter()?.name).toBe("Alice");
    expect(storage.getItem(oasisProfileKey("bitmap-map-avatar-skin"))).toBe("skin-A");
  });
  it("keeps one independent character per wallet and restores both on return", () => {
    wallet("wallet-A");
    saveCharacter({ ...blankCharacter(), name: "Alice" });
    saveClass("builder");
    wallet("wallet-B");
    expect(restoreOasisProfile()).toBe(false);
    expect(readCharacter()).toBeNull();
    saveCharacter({ ...blankCharacter(), name: "Bob" });
    saveClass("hashrunner");
    wallet("wallet-A");
    expect(restoreOasisProfile()).toBe(true);
    expect(readCharacter()?.name).toBe("Alice");
    expect(readClass()).toBe("builder");
    wallet("wallet-B");
    expect(restoreOasisProfile()).toBe(true);
    expect(readCharacter()?.name).toBe("Bob");
    expect(readClass()).toBe("hashrunner");
  });
  it("preserves old setup for the first wallet only without forcing creation again", () => {
    storage.setItem("bitmapwin:oasis-class", "cypherpunk");
    storage.setItem("bitmapwin:oasis-name", "Legacy");
    wallet("wallet-A");
    expect(restoreOasisProfile()).toBe(true);
    expect(readCharacter()?.name).toBe("Legacy");
    wallet("wallet-B");
    expect(restoreOasisProfile()).toBe(false);
  });
  it("does not skip creation for a new wallet or an unfinished draft", () => {
    wallet("wallet-A");
    expect(restoreOasisProfile()).toBe(false);
    storage.setItem(oasisProfileKey("bitmapwin:character"), JSON.stringify(blankCharacter()));
    expect(restoreOasisProfile()).toBe(false);
  });
});
