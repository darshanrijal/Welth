import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { ReactNode } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const ACTION_WIDTH = 88;
const GAP = 8;

type Props = {
  children: ReactNode;
  onDelete: () => void;
};

export function SwipeToDeleteRow({ children, onDelete }: Props) {
  const { width } = useWindowDimensions();
  const FULL_SWIPE = width * 0.55; // overshoot point that triggers delete

  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const armed = useSharedValue(false);

  const buzz = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

  const SPRING = { damping: 150, stiffness: 200 };

  const triggerDelete = () => {
    "worklet";
    armed.value = false;
    translateX.value = withSpring(0, SPRING); // slide content back right
    scheduleOnRN(onDelete); // alert appears while it settles
  };

  // Runs on the JS thread (called from the button's onPress)
  const handleButtonPress = () => {
    armed.value = false;
    translateX.value = withSpring(0, SPRING);
    onDelete();
  };

  const pan = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],

    onActivate: () => {
      "worklet";
      startX.value = translateX.value;
    },

    onUpdate: (e) => {
      "worklet";
      translateX.value = Math.min(0, startX.value + e.translationX);

      const isArmed = translateX.value < -FULL_SWIPE;
      if (isArmed !== armed.value) {
        armed.value = isArmed;
        scheduleOnRN(buzz);
      }
    },

    onDeactivate: (e) => {
      "worklet";
      const projected = translateX.value + e.velocityX * 0.1;

      if (translateX.value < -FULL_SWIPE) {
        triggerDelete();
      } else if (projected < -ACTION_WIDTH / 2) {
        translateX.value = withSpring(-ACTION_WIDTH, SPRING);
      } else {
        translateX.value = withSpring(0, SPRING);
      }
    },
  });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  // The reveal area is exactly as wide as the row has moved,
  // so the red pill inside it stretches with the overshoot.
  const revealStyle = useAnimatedStyle(() => ({
    width: Math.max(0, -translateX.value),
  }));

  // Icon fades in as the button opens and pops when the delete threshold is crossed
  const iconStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (-translateX.value - 20) / 40)),
    transform: [
      {
        scale: withSpring(armed.value ? 1.25 : 1, {
          damping: 15,
          stiffness: 300,
        }),
      },
    ],
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.reveal, revealStyle]}>
        <Pressable style={styles.deleteButton} onPress={handleButtonPress}>
          <Animated.View style={iconStyle}>
            <Ionicons name="trash-outline" size={24} color="#fff" />
          </Animated.View>
        </Pressable>
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.row, rowStyle]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: "#fff", overflow: "hidden" },
  row: { backgroundColor: "#fff" },
  reveal: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    paddingLeft: GAP,
    paddingRight: GAP,
    paddingVertical: GAP,
    overflow: "hidden",
  },
  deleteButton: {
    flex: 1,
    backgroundColor: "#FF3B30",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
