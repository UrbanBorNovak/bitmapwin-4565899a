import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { PLACES, SITE } from "@/lib/cafe";
import { tick } from "@/lib/haptics";
import { useTabScreenContent } from "@/lib/screen";
import { fonts, useThemeColors } from "@/lib/theme";

export default function WorldsScreen() {
  const content = useTabScreenContent();
  const colors = useThemeColors();

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={content}>
      <Text accessibilityRole="header" className="text-[34px] leading-[40px] text-foreground" style={{ fontFamily: fonts.display, letterSpacing: -0.5 }}>
        Worlds
      </Text>
      <Text className="mt-inline text-[15px] leading-[20px] text-muted-foreground">Each place opens on bitmapwin.app.</Text>

      <View className="mt-inset">
        {PLACES.map((p, i) => (
          <Pressable
            key={p.id}
            accessibilityRole="link"
            accessibilityLabel={`${p.name}. ${p.detail}`}
            onPress={() => {
              tick();
              void WebBrowser.openBrowserAsync(`${SITE}${p.path}`);
            }}
            className="min-h-[68px] flex-row items-center gap-item active:opacity-70"
          >
            <View className={`min-h-[68px] flex-1 flex-row items-center gap-item ${i < PLACES.length - 1 ? "border-b-hairline border-foreground/10" : ""}`}>
              <View className="flex-1">
                <Text className="text-[17px] leading-[22px] text-foreground" style={{ fontFamily: fonts.display }}>
                  {p.name}
                </Text>
                <Text className="text-[13px] leading-[18px] text-muted-foreground">{p.detail}</Text>
              </View>
              <SymbolView name={{ ios: "arrow.up.right", android: "arrow_outward", web: "arrow_outward" }} size={18} tintColor={colors.primary} />
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
