import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

/** Content padding for a tab screen's scroll view: iOS insets itself, Android and Quick view do not. */
export function useTabScreenContent() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    ...readable,
    paddingHorizontal: space.margin,
    paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
    paddingBottom: (Platform.OS === "web" ? clearance : 0) + space.group,
  };
}
