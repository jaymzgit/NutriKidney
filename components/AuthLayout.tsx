import React from "react";
import {
  Image,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Card from "./Card";
import KeyboardAvoider from "./KeyboardAvoider";

type Props = {
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
};

export default function AuthLayout({
  title,
  subtitle,
  footer,
  children,
}: Props) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoider>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingVertical: 32 }}
          keyboardShouldPersistTaps="handled"
          className="px-4"
        >
          <View className="w-full max-w-md self-center">
            <View className="mb-6">
              <View className="flex-row items-center mb-8">
                <Image
                  source={require("@/assets/icon.png")}
                  style={{ width: 48, height: 48, borderRadius: 12 }}
                  accessibilityIgnoresInvertColors
                />
                <Text className="text-title font-bold text-foreground ml-3">NutriKidney</Text>
              </View>
              <Text
                className="text-display font-bold text-foreground"
                accessibilityRole="header"
              >
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-body text-muted-foreground mt-1">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Card padded={false} className="p-6">{children}</Card>
            {footer ? <View className="items-center mt-6">{footer}</View> : null}
          </View>
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
