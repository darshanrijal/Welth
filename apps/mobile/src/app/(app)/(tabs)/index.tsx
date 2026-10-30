import { SafeAreaView } from "@/components/Styled_SAV";
import { authClient } from "@/lib/auth-client";
import { ActivityIndicator, Text, View } from "react-native";

export default function Index() {
  const { data } = authClient.useSession();
  if (!data) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator colorClassName="accent-primary" />
      </View>
    );
  }
  return (
    <SafeAreaView>
      <Text>Welcome {data.user.name}</Text>
    </SafeAreaView>
  );
}
