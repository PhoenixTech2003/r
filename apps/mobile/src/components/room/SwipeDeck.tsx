import type { CategoryId } from "@r/shared";
import { Dimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { QuestionCard } from "../category";

const SWIPE = 110;
const WIDTH = Dimensions.get("window").width;

/**
 * The current question card. The host swipes left for the next card and right
 * for the previous one; everyone else just sees the card.
 */
export function SwipeDeck({
  question,
  counter,
  isHost,
  onNext,
  onPrevious,
  canGoBack,
  sceneHeight,
}: {
  question: { text: string; category: CategoryId } | null;
  counter: string;
  isHost: boolean;
  onNext: () => void;
  onPrevious: () => void;
  canGoBack: boolean;
  sceneHeight: number;
}) {
  const x = useSharedValue(0);
  const pan = Gesture.Pan()
    .enabled(isHost)
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      x.value = !canGoBack && e.translationX > 0 ? e.translationX * 0.25 : e.translationX;
    })
    .onEnd((e) => {
      if (e.translationX < -SWIPE) {
        x.value = withTiming(-WIDTH, { duration: 180 }, () => {
          scheduleOnRN(onNext);
          x.value = 0;
        });
      } else if (e.translationX > SWIPE && canGoBack) {
        x.value = withTiming(WIDTH, { duration: 180 }, () => {
          scheduleOnRN(onPrevious);
          x.value = 0;
        });
      } else {
        x.value = withSpring(0);
      }
    });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${x.value / 30}deg` }],
  }));

  if (!question) {
    return (
      <View style={{ flex: 1, borderRadius: 28, backgroundColor: "#331A27", alignItems: "center", justifyContent: "center" }}>
        <QuestionCard category="fun" text="Shuffling your questions…" sceneHeight={0} style={{ opacity: 0.6 }} />
      </View>
    );
  }
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1 }, style]}>
        <QuestionCard
          category={question.category}
          text={question.text}
          counter={counter}
          sceneHeight={sceneHeight}
          hint={isHost ? "Swipe when everyone has talked it through" : "Talk it through together"}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </GestureDetector>
  );
}
