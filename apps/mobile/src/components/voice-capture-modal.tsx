import { SafeAreaView } from "@/components/Styled_SAV";
import { getAudioMimeType, uriToBase64 } from "@/lib/base64";
import { useTRPC } from "@/lib/trpc";
import { Ionicons } from "@expo/vector-icons";
import type { ExtractedTransaction } from "@repo/server/router";
import { useMutation } from "@tanstack/react-query";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

type Phase = "idle" | "recording" | "processing" | "error";

type VoiceCaptureModalProps = {
  visible: boolean;
  onClose: () => void;
  onExtracted: (result: ExtractedTransaction) => void;
};

function formatDuration(milliseconds: number) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function VoiceCaptureModal({
  visible,
  onClose,
  onExtracted,
}: VoiceCaptureModalProps) {
  const trpc = useTRPC();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 100);

  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const pulse = useSharedValue(0);
  const glow = useSharedValue(0);

  const extract = useMutation(
    trpc.ai.extractFromVoice.mutationOptions({
      onSuccess: (result) => {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => undefined);
        reset();
        onExtracted(result);
      },
      onError: (mutationError) => {
        setError(
          mutationError.message ||
            "We couldn't understand that recording. Please try again.",
        );
        setPhase("error");
      },
    }),
  );

  useEffect(() => {
    if (phase === "recording") {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 900 }),
          withTiming(0, { duration: 900 }),
        ),
        -1,
      );
      glow.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 650 }),
          withTiming(0.35, { duration: 650 }),
        ),
        -1,
      );
    } else {
      cancelAnimation(pulse);
      cancelAnimation(glow);
      pulse.value = withTiming(0, { duration: 200 });
      glow.value = withTiming(0.35, { duration: 200 });
    }
  }, [phase, pulse, glow]);

  useEffect(() => {
    if (!visible && recorder.isRecording) {
      recorder.stop().catch(() => undefined);
    }
  }, [visible, recorder]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.45, 0]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.9]) }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: interpolate(glow.value, [0, 1], [0.96, 1.06]) }],
  }));

  const reset = () => {
    setPhase("idle");
    setError(null);
    setPermissionDenied(false);
  };

  const close = () => {
    if (recorder.isRecording) {
      recorder.stop().catch(() => undefined);
    }
    reset();
    onClose();
  };

  const startRecording = async () => {
    setError(null);
    setPermissionDenied(false);

    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();

      if (!permission.granted) {
        setPermissionDenied(true);
        setPhase("error");
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase("recording");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
        () => undefined,
      );
    } catch (recordingError) {
      setError(
        recordingError instanceof Error
          ? recordingError.message
          : "Couldn't start recording. Please try again.",
      );
      setPhase("error");
    }
  };

  const stopRecording = async () => {
    setPhase("processing");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
      () => undefined,
    );

    try {
      await recorder.stop();
      const uri = recorder.uri;

      if (!uri) {
        throw new Error("No audio was recorded. Please try again.");
      }

      const base64Audio = await uriToBase64(uri);
      extract.mutate({
        base64Audio,
        mimeType: getAudioMimeType(uri),
      });
    } catch (recordingError) {
      setError(
        recordingError instanceof Error
          ? recordingError.message
          : "Couldn't read that recording. Please try again.",
      );
      setPhase("error");
    }
  };

  const handleMicPress = () => {
    if (phase === "idle") {
      startRecording();
    } else if (phase === "recording") {
      stopRecording();
    }
  };

  const statusText =
    phase === "recording"
      ? "Listening… tap to stop"
      : phase === "processing"
        ? "Transcribing your note…"
        : phase === "error"
          ? "Something went wrong"
          : "Tap the mic and describe your transaction";

  const helperText =
    phase === "recording"
      ? "Try: “I spent 450 on groceries yesterday.”"
      : "Include the amount and what it was for. We'll fill in the rest.";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          className="flex-1"
          accessibilityRole="button"
          accessibilityLabel="Close voice entry"
          onPress={phase === "processing" ? undefined : close}
        />

        <SafeAreaView
          className="bg-card rounded-t-[32px] px-6 pt-3 pb-4"
          edges={["bottom"]}
        >
          <View className="mb-6 h-1 w-10 self-center rounded-full bg-black/10" />

          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-4">
              <Text className="text-foreground text-xl font-bold">
                Voice entry
              </Text>
              <Text className="text-subtle mt-1 text-sm leading-5">
                {statusText}
              </Text>
            </View>

            <Pressable
              hitSlop={12}
              disabled={phase === "processing"}
              accessibilityRole="button"
              accessibilityLabel="Close voice entry"
              onPress={close}
              className="bg-sidebar h-9 w-9 items-center justify-center rounded-full"
              style={{ opacity: phase === "processing" ? 0.4 : 1 }}
            >
              <Ionicons name="close" size={18} color="#5B7468" />
            </Pressable>
          </View>

          <View className="mt-8 items-center">
            <View className="h-40 w-40 items-center justify-center">
              {phase === "recording" ? (
                <Animated.View
                  className="bg-error/15 absolute h-32 w-32 rounded-full"
                  style={ringStyle}
                />
              ) : null}

              {phase === "processing" ? (
                <View className="bg-primary-soft absolute h-32 w-32 items-center justify-center rounded-full">
                  <ActivityIndicator size="large" color="#0F9D6E" />
                </View>
              ) : null}

              {phase === "error" ? (
                <View className="bg-error-soft absolute h-32 w-32 items-center justify-center rounded-full">
                  <Ionicons name="alert-circle" size={40} color="#EF4444" />
                </View>
              ) : null}

              {phase === "idle" ? (
                <>
                  <View className="bg-primary-soft/60 absolute h-36 w-36 rounded-full" />
                  <View className="bg-primary-soft absolute h-28 w-28 rounded-full" />
                </>
              ) : null}

              <Animated.View style={glowStyle}>
                <Pressable
                  disabled={phase === "processing"}
                  accessibilityRole="button"
                  accessibilityLabel={
                    phase === "recording" ? "Stop recording" : "Start recording"
                  }
                  onPress={
                    phase === "error" ? startRecording : handleMicPress
                  }
                  className={
                    phase === "recording"
                      ? "bg-error h-20 w-20 items-center justify-center rounded-full"
                      : "bg-primary h-20 w-20 items-center justify-center rounded-full"
                  }
                  style={{ opacity: phase === "processing" ? 0.6 : 1 }}
                >
                  <Ionicons
                    name={phase === "recording" ? "stop" : "mic"}
                    size={32}
                    color="#FFFFFF"
                  />
                </Pressable>
              </Animated.View>
            </View>

            <Text className="text-foreground mt-4 text-2xl font-bold tabular-nums">
              {phase === "recording"
                ? formatDuration(recorderState.durationMillis)
                : phase === "processing"
                  ? "Working…"
                  : phase === "error"
                    ? "Try again"
                    : "Ready"}
            </Text>

            {phase === "recording" ? (
              <View className="mt-4 flex-row items-end gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
                  <WaveBar key={bar} index={bar} />
                ))}
              </View>
            ) : null}

            {permissionDenied ? (
              <View className="bg-error-soft mt-5 rounded-2xl px-4 py-3">
                <Text className="text-error text-center text-sm leading-5">
                  Microphone access is off. Enable it in Settings to use voice
                  entry.
                </Text>
                <Pressable
                  className="mt-2 self-center"
                  accessibilityRole="button"
                  onPress={() => Linking.openSettings()}
                >
                  <Text className="text-error text-sm font-semibold underline">
                    Open settings
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {error && !permissionDenied ? (
              <Text className="text-error mt-4 px-2 text-center text-sm leading-5">
                {error}
              </Text>
            ) : null}
          </View>

          <View className="mt-7 rounded-2xl bg-sidebar px-4 py-3.5">
            <Text className="text-subtle text-center text-xs leading-5">
              {helperText}
            </Text>
          </View>

          <View className="mt-4 flex-row items-center justify-center gap-1.5">
            <Ionicons name="lock-closed" size={12} color="#8AA396" />
            <Text className="text-muted text-[11px]">
              Audio is only used to fill in this transaction.
            </Text>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function WaveBar({ index }: { index: number }) {
  const progress = useSharedValue(0.2);

  useEffect(() => {
    progress.value = withRepeat(
      withSequence(
        withTiming(0.3 + ((index * 37) % 70) / 100, {
          duration: 260 + index * 34,
        }),
        withTiming(0.2, { duration: 220 + index * 26 }),
      ),
      -1,
      true,
    );

    return () => cancelAnimation(progress);
  }, [index, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: progress.value }],
  }));

  return (
    <Animated.View
      className="bg-error w-1.5 rounded-full"
      style={[{ height: 34 }, style]}
    />
  );
}
