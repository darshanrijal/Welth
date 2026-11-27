import { NativeTabs } from "expo-router/native-tabs";
import { DynamicColorIOS, Platform, useColorScheme } from "react-native";

// colors from global.css
const iosSelected =
  Platform.OS === "ios"
    ? DynamicColorIOS({ light: "#16A34A", dark: "#34D399" })
    : "#16A34A";
const iosMuted =
  Platform.OS === "ios"
    ? DynamicColorIOS({ light: "#5B7468", dark: "#8AA396" })
    : "#5B7468";
const iosBackground =
  Platform.OS === "ios"
    ? DynamicColorIOS({ light: "#F6FBF8", dark: "#0B1F16" })
    : "#F6FBF8";
const iosShadow =
  Platform.OS === "ios"
    ? DynamicColorIOS({ light: "#DCEFE4", dark: "#0B1F16" })
    : "#DCEFE4";

export default function TabLayout() {
  const isDark = useColorScheme() === "dark";

  const selectedTint =
    Platform.OS === "ios" ? iosSelected : isDark ? "#34D399" : "#16A34A";
  const mutedColor =
    Platform.OS === "ios" ? iosMuted : isDark ? "#8AA396" : "#5B7468";
  const tabBarBackground =
    Platform.OS === "ios" ? iosBackground : isDark ? "#0B1F16" : "#F6FBF8";

  return (
    <NativeTabs
      tintColor={selectedTint}
      iconColor={mutedColor}
      labelStyle={{
        default: { color: mutedColor, fontSize: 11, fontWeight: "500" },
        selected: { color: selectedTint, fontSize: 11, fontWeight: "600" },
      }}
      backgroundColor={tabBarBackground}
      shadowColor={Platform.OS === "ios" ? iosShadow : "#DCEFE4"}
      rippleColor={isDark ? "rgba(52, 211, 153, 0.20)" : "#DCFCE7"}
      indicatorColor={isDark ? "rgba(52, 211, 153, 0.24)" : "#DCFCE7"}
      minimizeBehavior="onScrollDown"
      tabBarRespectsIMEInsets
      labelVisibilityMode="selected"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
          md={{ default: "home", selected: "home_filled" }}
        />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="transactions">
        <NativeTabs.Trigger.Icon
          sf={{
            default: "arrow.up.arrow.down.circle",
            selected: "arrow.up.arrow.down.circle.fill",
          }}
          md="receipt_long"
        />
        <NativeTabs.Trigger.Label>Transactions</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="add-transaction">
        <NativeTabs.Trigger.Icon
          sf={{ default: "plus.circle", selected: "plus.circle.fill" }}
          md="add_circle"
        />
        <NativeTabs.Trigger.Label>Add</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="assistant" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
        <NativeTabs.Trigger.Label>Assistant</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon
          sf={{
            default: "person.crop.circle",
            selected: "person.crop.circle.fill",
          }}
          md="person"
        />
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
