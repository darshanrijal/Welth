import { TRPCProviderWrapper } from "@/components/providers/trpc-provider";
import "@/global.css";
import { Slot } from "expo-router";

export default function RootLayout() {
  return (
    <TRPCProviderWrapper>
      <Slot />
    </TRPCProviderWrapper>
  );
}
