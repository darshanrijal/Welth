import { TRPCProviderWrapper } from "@/components/providers/trpc-provider";
import "@/global.css";
import { Slot } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TRPCProviderWrapper>
        <Slot />
      </TRPCProviderWrapper>
    </GestureHandlerRootView>
  );
}
