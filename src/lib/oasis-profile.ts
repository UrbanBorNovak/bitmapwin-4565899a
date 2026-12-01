import { blankCharacter, readCharacter, saveCharacter } from "./character";
import { CLASSES, readClass, saveClass } from "./oasis-classes";
import { avatarModelInscription, avatarSkinInscription, setAvatarModelInscription, setAvatarSkinInscription, setMapHandle } from "./map-identity";
import { oasisProfileKey } from "./oasis-profile-storage";

/** Restore only cosmetic preferences, never wallet proof or game rewards. */
export function restoreOasisProfile(): boolean {
  try {
    const character = readCharacter();
    const calling = readClass();
    if (!calling && (!character || character.savedAt <= 0)) return false;
    const restored = character ?? saveCharacter({
      ...blankCharacter(),
      name: window.localStorage.getItem(oasisProfileKey("bitmapwin:oasis-name")) ?? "Explorer",
      calling: calling ?? "miner",
      avatarModel: avatarModelInscription(),
      avatarSkin: avatarSkinInscription(),
    });
    if (!calling) saveClass(CLASSES.find((c) => c.id === restored.calling)?.id ?? "miner");
    setAvatarModelInscription(restored.avatarModel);
    setAvatarSkinInscription(restored.avatarSkin);
    setMapHandle(restored.name);
    return true;
  } catch { return false; }
}