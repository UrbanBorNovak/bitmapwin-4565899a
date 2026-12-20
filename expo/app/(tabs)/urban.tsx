import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { URBAN_TOPICS, URBAN_WELCOME } from "@/lib/cafe";
import { tick } from "@/lib/haptics";
import { useTabScreenContent } from "@/lib/screen";
import { fonts } from "@/lib/theme";

type TopicId = (typeof URBAN_TOPICS)[number]["id"];

export default function UrbanScreen() {
  const content = useTabScreenContent();
  const [topicId, setTopicId] = useState<TopicId | null>(null);
  const topic = URBAN_TOPICS.find((t) => t.id === topicId);

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={content}>
      <View className="flex-row items-center gap-inset">
        <Image
          source={require("../../assets/urban.webp")}
          accessibilityLabel="Urban smiling, drawn as a voxel bartender"
          contentFit="cover"
          transition={200}
          style={{ width: 112, height: 112, borderRadius: 22 }}
        />
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-[34px] leading-[40px] text-foreground" style={{ fontFamily: fonts.display, letterSpacing: -0.5 }}>
            Urban
          </Text>
          <Text className="text-[15px] leading-[20px] text-muted-foreground">Behind the bar at Aroma and Meat Point</Text>
          <Text className="mt-inline text-[13px] leading-[18px] text-muted-foreground">AI-styled portrait</Text>
        </View>
      </View>

      <View accessibilityLiveRegion="polite" className="mt-group rounded-card border-hairline border-foreground/10 bg-card p-inset">
        <Text className="text-[13px] text-primary" style={{ fontFamily: fonts.displayMedium, letterSpacing: 2 }}>
          URBAN SAYS
        </Text>
        <Text className="mt-stack text-[17px] leading-[24px] text-foreground">{topic?.answer ?? URBAN_WELCOME}</Text>
      </View>

      <Text accessibilityRole="header" className="mt-group text-[22px] leading-[28px] text-foreground" style={{ fontFamily: fonts.display }}>
        Ask him
      </Text>
      <View className="mt-item gap-stack">
        {URBAN_TOPICS.map((t) => {
          const selected = t.id === topicId;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                tick();
                setTopicId(t.id);
              }}
              className={`min-h-[52px] justify-center rounded-control px-inset py-item active:opacity-80 ${selected ? "bg-primary" : "bg-secondary"}`}
            >
              <Text className={`text-[17px] leading-[22px] ${selected ? "text-primary-foreground" : "text-foreground"}`}>{t.question}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text className="mt-group text-[13px] leading-[18px] text-muted-foreground">
        Talking here adds no stamps and includes no free drink. For adults of legal drinking age.
      </Text>
    </ScrollView>
  );
}
