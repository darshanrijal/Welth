import { SafeAreaView } from "@/components/Styled_SAV";
import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/lib/trpc";
import { Ionicons } from "@expo/vector-icons";
import { useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView as ScreenSafeAreaView } from "react-native-screens/experimental";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: Date;
};

const SUGGESTIONS = [
  { question: "How much did I spend on food?", icon: "restaurant-outline" },
  { question: "Where did my money go this month?", icon: "calendar-outline" },
  { question: "Am I sticking to my budget?", icon: "pie-chart-outline" },
  { question: "What was my biggest expense?", icon: "trending-up-outline" },
] as const;

function nextId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function Assistant() {
  const trpc = useTRPC();
  const { data: session } = authClient.useSession();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const isDark = useColorScheme() === "dark";

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const chat = useMutation(trpc.assistant.chat.mutationOptions());

  const sending = chat.isPending;
  const currency = session?.user.currency ?? "NPR";

  const scrollToEnd = () => {
    requestAnimationFrame(() =>
      scrollRef.current?.scrollToEnd({ animated: true }),
    );
  };

  const ask = (history: ChatMessage[]) => {
    setError(null);
    scrollToEnd();

    chat.mutate(
      {
        messages: history.slice(-20).map((message) => ({
          role: message.role,
          content: message.text,
        })),
      },
      {
        onSuccess: (result) => {
          setMessages((current) => [
            ...current,
            {
              id: nextId(),
              role: "assistant",
              text: result.text,
              createdAt: new Date(),
            },
          ]);
          scrollToEnd();
        },
        onError: (mutationError) => {
          setError(
            mutationError.message ||
              "The assistant couldn't answer that. Please try again.",
          );
          scrollToEnd();
        },
      },
    );
  };

  const send = (value: string) => {
    const text = value.trim();
    if (!text || sending) {
      return;
    }

    Keyboard.dismiss();
    setDraft("");

    const history = [
      ...messages,
      {
        id: nextId(),
        role: "user" as const,
        text,
        createdAt: new Date(),
      },
    ];
    setMessages(history);
    ask(history);
  };

  const retry = () => {
    if (sending) {
      return;
    }
    ask(messages);
  };

  return (
    <ScreenSafeAreaView
      edges={{ bottom: true }}
      style={[
        styles.screen,
        { backgroundColor: isDark ? "#0B1F16" : "#F6FBF8" },
      ]}
    >
      <SafeAreaView className="bg-background flex-1" edges={["top"]}>
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View className="px-5 pt-2 pb-2">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-accent text-[10px] font-bold tracking-[2px] uppercase">
                  Welth assistant
                </Text>
                <Text className="text-foreground mt-1 text-[26px] font-bold">
                  Ask Welth
                </Text>
                <Text className="text-muted mt-1 text-xs">
                  Clear answers from your last 30 days.
                </Text>
              </View>

              <View
                className="bg-primary h-11 w-11 items-center justify-center rounded-2xl"
                style={styles.iconShadow}
              >
                <Ionicons name="sparkles" size={20} color="#FFFFFF" />
              </View>
            </View>

            <View className="bg-primary-soft mt-3 flex-row items-center gap-2 self-start rounded-full px-3 py-1.5">
              <View className="bg-primary h-1.5 w-1.5 rounded-full" />
              <Text className="text-accent text-[11px] font-semibold">
                Last 30 days · {currency}
              </Text>
            </View>
          </View>

          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerClassName="px-5 pb-6"
            contentInsetAdjustmentBehavior="never"
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              if (messages.length > 0) {
                scrollRef.current?.scrollToEnd({ animated: false });
              }
            }}
          >
            {messages.length === 0 ? (
              <View>
                <View
                  className="border-border bg-card mt-1 overflow-hidden rounded-3xl border p-5"
                  style={styles.introShadow}
                >
                  <View style={styles.introGlow} />

                  <View className="bg-primary-soft h-11 w-11 items-center justify-center rounded-2xl">
                    <Ionicons name="sparkles" size={21} color="#0F9D6E" />
                  </View>

                  <Text className="text-foreground mt-4 text-lg font-bold">
                    Get clarity in seconds
                  </Text>
                  <Text className="text-subtle mt-1.5 text-sm leading-5">
                    Ask about spending, your budget, or where your money went.
                    Welth checks your recent activity before answering.
                  </Text>
                </View>

                <View className="mt-5">
                  <View className="mb-3 flex-row items-center justify-between">
                    <Text className="text-foreground text-sm font-semibold">
                      Try asking
                    </Text>
                    <Text className="text-muted text-[11px]">Tap to send</Text>
                  </View>

                  <View className="flex-wrap gap-2">
                    {SUGGESTIONS.map((suggestion) => (
                      <Pressable
                        key={suggestion.question}
                        accessibilityRole="button"
                        accessibilityLabel={`Ask: ${suggestion.question}`}
                        disabled={sending}
                        onPress={() => send(suggestion.question)}
                        className="border-border bg-card flex-1 flex-row items-center gap-2 rounded-2xl border px-3 py-3"
                        style={({ pressed }) => ({
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <View className="bg-primary-soft h-7 w-7 items-center justify-center rounded-full">
                          <Ionicons
                            name={suggestion.icon}
                            size={13}
                            color="#0F9D6E"
                          />
                        </View>
                        <Text
                          className="text-foreground flex-1 text-xs leading-4 font-medium"
                          numberOfLines={2}
                        >
                          {suggestion.question}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>
            ) : (
              <View className="gap-4">
                {messages.map((message) => {
                  const isUser = message.role === "user";

                  return (
                    <View
                      key={message.id}
                      className={isUser ? "items-end" : "items-start"}
                    >
                      <View style={{ maxWidth: isUser ? "86%" : "92%" }}>
                        {!isUser ? (
                          <View className="mb-1.5 flex-row items-center gap-1.5 pl-1">
                            <Ionicons
                              name="sparkles"
                              size={12}
                              color="#0F9D6E"
                            />
                            <Text className="text-accent text-[11px] font-bold">
                              Welth
                            </Text>
                          </View>
                        ) : null}

                        <View
                          className={
                            isUser
                              ? "bg-primary rounded-2xl rounded-br-md px-4 py-3"
                              : "border-border bg-card rounded-2xl rounded-tl-md border px-4 py-3"
                          }
                          style={styles.bubble}
                        >
                          <Text
                            className={
                              isUser
                                ? "text-primary-foreground text-sm leading-5"
                                : "text-foreground text-sm leading-5"
                            }
                          >
                            {message.text}
                          </Text>
                        </View>

                        <Text
                          className={`text-muted mt-1 px-1 text-[10px] ${isUser ? "text-right" : "text-left"}`}
                        >
                          {format(message.createdAt, "h:mm a")}
                        </Text>
                      </View>
                    </View>
                  );
                })}

                {sending ? (
                  <View
                    className="items-start"
                    accessibilityLabel="Welth is typing"
                    accessibilityLiveRegion="polite"
                  >
                    <View className="mb-1.5 flex-row items-center gap-1.5 pl-1">
                      <Ionicons name="sparkles" size={12} color="#0F9D6E" />
                      <Text className="text-accent text-[11px] font-bold">
                        Welth
                      </Text>
                    </View>
                    <View
                      className="border-border bg-card flex-row items-center gap-1.5 rounded-2xl rounded-tl-md border px-4 py-4"
                      style={styles.bubble}
                    >
                      <TypingDot delay={0} />
                      <TypingDot delay={180} />
                      <TypingDot delay={360} />
                    </View>
                  </View>
                ) : null}

                {error ? (
                  <View
                    className="items-start"
                    accessibilityLiveRegion="polite"
                  >
                    <View
                      className="mb-1.5 flex-row items-center gap-1.5 pl-1"
                      style={{ maxWidth: "92%" }}
                    >
                      <Ionicons name="alert-circle" size={12} color="#EF4444" />
                      <Text className="text-error text-[11px] font-bold">
                        Couldn&apos;t answer
                      </Text>
                    </View>
                    <View
                      className="bg-error-soft border-error/20 rounded-2xl border px-4 py-3"
                      style={[{ maxWidth: "92%" }, styles.bubble]}
                    >
                      <Text className="text-error text-xs leading-5">
                        {error}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Retry question"
                        onPress={retry}
                        className="bg-error mt-3 flex-row items-center gap-1.5 self-start rounded-full px-3 py-1.5"
                      >
                        <Ionicons name="refresh" size={12} color="#FFFFFF" />
                        <Text className="text-error-foreground text-[11px] font-bold">
                          Try again
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>

          <View className="px-4 pt-2 pb-2" style={styles.composerShadow}>
            <View
              className="border-border bg-card flex-row items-end rounded-3xl border py-1 pr-1.5 pl-4"
              style={styles.composerCard}
            >
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Ask about your money…"
                placeholderTextColor="#8AA396"
                accessibilityLabel="Message Welth"
                multiline
                maxLength={4000}
                returnKeyType="send"
                onSubmitEditing={() => send(draft)}
                className="text-foreground max-h-28 flex-1 py-2.5 text-sm"
                style={styles.input}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                disabled={!draft.trim() || sending}
                onPress={() => send(draft)}
                className="bg-primary mb-1 h-9 w-9 items-center justify-center rounded-full"
                style={({ pressed }) => ({
                  opacity: !draft.trim() || sending ? 0.4 : pressed ? 0.8 : 1,
                })}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="arrow-up" size={19} color="#FFFFFF" />
                )}
              </Pressable>
            </View>

            <View className="mt-2 flex-row items-center justify-center gap-1.5">
              <Ionicons name="lock-closed" size={11} color="#8AA396" />
              <Text className="text-muted text-[10px]">
                Answers use only your own transaction data
              </Text>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenSafeAreaView>
  );
}

function TypingDot({ delay }: { delay: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    const animation = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 260 }),
          withTiming(0, { duration: 260 }),
        ),
        -1,
        false,
      ),
    );

    progress.value = animation;

    return () => cancelAnimation(progress);
  }, [delay, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.8, 1.25]) }],
    opacity: interpolate(progress.value, [0, 1], [0.45, 1]),
  }));

  return (
    <Animated.View className="bg-primary h-2 w-2 rounded-full" style={style} />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  input: {
    maxHeight: 112,
    textAlignVertical: "top",
    includeFontPadding: false,
  },
  introGlow: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(52, 211, 153, 0.14)",
  },
  iconShadow: {
    shadowColor: "#0F9D6E",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 3,
  },
  introShadow: {
    shadowColor: "#0B1F16",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 10,
    elevation: 2,
  },
  bubble: {
    shadowColor: "#0B1F16",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 1,
  },
  composerShadow: {
    shadowColor: "#0B1F16",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: -3 },
    shadowRadius: 12,
    elevation: 8,
  },
  composerCard: {
    shadowColor: "#0B1F16",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
});
