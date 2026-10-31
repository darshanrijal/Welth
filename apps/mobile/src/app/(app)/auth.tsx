import { authClient } from "@/lib/auth-client";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { Image } from "expo-image";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const googleIconSource = require("@/assets/images/google-icon.svg");

function GoogleButtonContent({ loading }: { loading: boolean }) {
  return (
    <>
      {loading ? (
        <ActivityIndicator size="small" colorClassName="accent-primary" />
      ) : (
        <Image
          source={googleIconSource}
          style={styles.googleIcon}
          contentFit="contain"
        />
      )}
      <Text
        numberOfLines={1}
        className="text-foreground text-base font-semibold"
      >
        {loading ? "Signing in…" : "Continue with Google"}
      </Text>
    </>
  );
}

export default function AuthScreen() {
  const hasLiquidGlass = Platform.OS === "ios" && isGlassEffectAPIAvailable();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = async () => {
    if (isSigningIn) {
      return;
    }

    setIsSigningIn(true);

    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/(app)/(tabs)",
      });

      if (error) {
        Alert.alert(
          "Sign in failed",
          error.message || "Please try again in a moment.",
        );
        return;
      }
    } catch (error) {
      Alert.alert(
        "Sign in failed",
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View className="bg-background flex-1 justify-center px-6">
        {/* so the glass has something to refract */}
        <View style={styles.topGlow} />
        <View style={styles.bottomGlow} />

        <View className="items-center">
          <Image
            source={require("@/assets/images/finance-logo.png")}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="Welth logo"
          />
          <Text className="text-foreground mt-6 text-4xl font-bold">Welth</Text>
          <Text className="text-subtle mt-2 px-8 text-center text-base leading-6">
            Every transaction, one clear picture of your money.
          </Text>
        </View>

        <View className="mt-16">
          {hasLiquidGlass ? (
            <GlassView
              style={styles.glassButton}
              glassEffectStyle="regular"
              isInteractive
              colorScheme="light"
            >
              <Pressable
                style={[
                  styles.glassPressable,
                  isSigningIn && styles.buttonDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                accessibilityState={{
                  busy: isSigningIn,
                  disabled: isSigningIn,
                }}
                disabled={isSigningIn}
                onPress={handleSignIn}
              >
                <GoogleButtonContent loading={isSigningIn} />
              </Pressable>
            </GlassView>
          ) : (
            <Pressable
              className="border-border bg-card h-14 w-full flex-row items-center justify-center gap-3 rounded-full border"
              style={isSigningIn ? styles.buttonDisabled : undefined}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              accessibilityState={{ busy: isSigningIn, disabled: isSigningIn }}
              disabled={isSigningIn}
              onPress={handleSignIn}
            >
              <GoogleButtonContent loading={isSigningIn} />
            </Pressable>
          )}

          {/* TODO: Create a ToS and Privacy page later */}
          <Text className="text-subtle mt-6 px-6 text-center text-xs leading-5">
            By continuing you agree to our{" "}
            <Text className="text-foreground font-semibold">
              Terms of Service
            </Text>{" "}
            and{" "}
            <Text className="text-foreground font-semibold">
              Privacy Policy
            </Text>
            .
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F6FBF8",
  },
  topGlow: {
    position: "absolute",
    top: -140,
    right: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(34, 197, 94, 0.10)",
  },
  bottomGlow: {
    position: "absolute",
    bottom: -120,
    left: -110,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: "rgba(34, 197, 94, 0.16)",
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 24,
    shadowColor: "#0B1F16",
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  glassButton: {
    height: 56,
    borderRadius: 28,
    alignSelf: "stretch",
  },
  glassPressable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 20,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
