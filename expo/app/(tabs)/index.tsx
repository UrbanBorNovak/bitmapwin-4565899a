import * as WebBrowser from "expo-web-browser";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { CARD_SIZE, HOUSE_LIST, MILESTONES, SITE, isMilestone } from "@/lib/cafe";
import { impact } from "@/lib/haptics";
import { useTabScreenContent } from "@/lib/screen";
import { fonts } from "@/lib/theme";

const PUNCHES = Array.from({ length: CARD_SIZE }, (_, i) => i + 1);

export default function CardScreen() {
  const content = useTabScreenContent();
  const openCard = () => {
    impact();
    void WebBrowser.openBrowserAsync(`${SITE}/cafe-club`);
  };

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={content}>
      <Text className="text-[13px] text-primary" style={{ fontFamily: fonts.displayMedium, letterSpacing: 2 }}>
        MADE URBAN BY AROMA
      </Text>
      <Text accessibilityRole="header" className="mt-inline text-[34px] leading-[40px] text-foreground" style={{ fontFamily: fonts.display, letterSpacing: -0.5 }}>
        Cafe Club
      </Text>

      <View
        accessibilityLabel={`Patron card with ${CARD_SIZE} punches. Punches 3, 5 and 8 open something.`}
        className="mt-inset rounded-card border-hairline border-foreground/10 bg-card p-inset"
      >
        <View className="flex-row items-baseline justify-between">
          <Text className="text-[13px] text-muted-foreground" style={{ fontFamily: fonts.displayMedium, letterSpacing: 2 }}>
            PATRON CARD
          </Text>
          <Text className="text-[13px] text-muted-foreground">One stamp a visit</Text>
        </View>
        <View className="mt-inset flex-row flex-wrap justify-between gap-y-item">
          {PUNCHES.map((n) => (
            <View key={n} className="w-1/4 items-center">
              <View
                className={`h-[60px] w-[60px] items-center justify-center rounded-full ${isMilestone(n) ? "border-2 border-primary" : "border border-foreground/20"}`}
              >
                <Text
                  className={isMilestone(n) ? "text-[22px] text-primary" : "text-[22px] text-muted-foreground"}
                  style={{ fontFamily: fonts.display, fontVariant: ["tabular-nums"] }}
                >
                  {n}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Stamp my card"
          accessibilityHint="Opens your card on bitmapwin.app"
          onPress={openCard}
          className="mt-inset min-h-[52px] items-center justify-center rounded-control bg-primary active:bg-primary/85"
        >
          <Text className="text-[17px] text-primary-foreground" style={{ fontFamily: fonts.display }}>
            Stamp my card
          </Text>
        </Pressable>
        <Text className="mt-stack text-center text-[13px] leading-[18px] text-muted-foreground">
          Opens your card on bitmapwin.app, where your stamps are kept.
        </Text>
      </View>

      <Text accessibilityRole="header" className="mt-group text-[22px] leading-[28px] text-foreground" style={{ fontFamily: fonts.display }}>
        What the card opens
      </Text>
      <View className="mt-item">
        {MILESTONES.map((m, i) => (
          <View key={m.at} className="min-h-[60px] flex-row items-center gap-item">
            <View className="h-[36px] w-[36px] items-center justify-center rounded-full border-2 border-primary">
              <Text className="text-[15px] text-primary" style={{ fontFamily: fonts.display }}>
                {m.at}
              </Text>
            </View>
            <View className={`min-h-[60px] flex-1 justify-center ${i < MILESTONES.length - 1 ? "border-b-hairline border-foreground/10" : ""}`}>
              <Text className="text-[17px] leading-[22px] text-foreground">{m.name}</Text>
              <Text className="text-[13px] leading-[18px] text-muted-foreground">{m.detail}</Text>
            </View>
          </View>
        ))}
      </View>

      <Text accessibilityRole="header" className="mt-group text-[22px] leading-[28px] text-foreground" style={{ fontFamily: fonts.display }}>
        House list
      </Text>
      <View className="mt-item gap-inset">
        {HOUSE_LIST.map((r) => (
          <View key={r.id} className="rounded-card bg-card p-inset">
            <Text className="text-[17px] leading-[22px] text-foreground" style={{ fontFamily: fonts.display }}>
              {r.name}
            </Text>
            <Text className="mt-inline text-[13px] leading-[18px] text-muted-foreground">{r.serve}</Text>
            <View className="mt-item gap-inline">
              {r.spec.map((line) => (
                <Text key={line} className="text-[15px] leading-[20px] text-foreground">
                  {line}
                </Text>
              ))}
            </View>
            <Text className="mt-item text-[13px] leading-[18px] text-muted-foreground">Garnish: {r.garnish}</Text>
          </View>
        ))}
      </View>

      <Text className="mt-group text-[13px] leading-[18px] text-muted-foreground">
        For adults of legal drinking age. The card opens menu entries, not free drinks; ask staff about price and availability.
      </Text>
    </ScrollView>
  );
}
