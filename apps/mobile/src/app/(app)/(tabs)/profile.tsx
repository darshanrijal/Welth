import { authClient } from "@/lib/auth-client";
import { Button, View } from "react-native";

export default function Profile() {
  return (
    <View className="flex-1 items-center justify-center">
      <Button
        title="Sign out"
        colorClassName="accent-primary"
        onPress={() => authClient.signOut({ callbackURL: "/auth" })}
      />
    </View>
  );
}
