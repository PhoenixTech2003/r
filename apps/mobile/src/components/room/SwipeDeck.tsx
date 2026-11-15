import type { CategoryId } from "@r/shared";
import { useEffect, useState } from "react";
import { Dimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { QuestionCard } from "../category";

const SWIPE = 110;
const WIDTH = Dimensions.get("window").width;

type Question = { _id: string; index: number; text: string; category: CategoryId };
/** A card on its way off the table, and which way it's going (-1 left, 1 right). */
type Leaving = { question: Question; dir: number };

/**
 * The current question card. The host swipes left for the next card and right
 * for the previous one. When the card changes, everyone sees the old one fly
 * off the same way and the new one rise up from the deck.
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
  question: Question | null;
  counter: string;
  isHost: boolean;
  onNext: () => void;
  onPrevious: () => void;
  canGoBack: boolean;
  sceneHeight: number;
}) {
  const x = useSharedValue(0);
  const enter = useSharedValue(1);
  const leaveX = useSharedValue(0);
  const [shown, setShown] = useState(question);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  // The id of a card the host already threw off with their finger.
  const [thrown, setThrown] = useState<string | null>(null);

  // A new card: animate the old one away unless the host's swipe already did.
  if (question?._id !== shown?._id) {
    setShown(question);
    if (shown && question && shown._id !== thrown) {
      setLeaving({ question: shown, dir: question.index > shown.index ? -1 : 1 });
    }
    setThrown(null);
  }

  useEffect(() => {
    if (!shown) return;
    x.set(0);
    enter.set(0);
    enter.set(withTiming(1, { duration: 280, easing: Easing.out(Easing.back(1.4)) }));
  }, [shown, x, enter]);

  useEffect(() => {
    if (!leaving) return;
    leaveX.set(0);
    leaveX.set(
      withTiming(leaving.dir * WIDTH * 1.2, { duration: 320, easing: Easing.in(Easing.quad) }, (done) => {
        if (done) scheduleOnRN(setLeaving, null);
      }),
    );
  }, [leaving, leaveX]);

  // No new card came (the next one is still being written, say): bring this one back.
  useEffect(() => {
    if (!thrown) return;
    const t = setTimeout(() => {
      setThrown(null);
      x.set(withSpring(0));
    }, 1500);
    return () => clearTimeout(t);
  }, [thrown, x]);

  const throwCard = (id: string, move: () => void) => {
    setThrown(id);
    move();
  };

  const id = question?._id ?? "";
  const pan = Gesture.Pan()
    .enabled(isHost && question !== null)
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      x.set(!canGoBack && e.translationX > 0 ? e.translationX * 0.25 : e.translationX);
    })
    .onEnd((e) => {
      if (e.translationX < -SWIPE) {
        // Ask for the next card as the throw starts; it's usually there before the throw ends.
        scheduleOnRN(throwCard, id, onNext);
        x.set(withTiming(-WIDTH * 1.2, { duration: 200 }));
      } else if (e.translationX > SWIPE && canGoBack) {
        scheduleOnRN(throwCard, id, onPrevious);
        x.set(withTiming(WIDTH * 1.2, { duration: 200 }));
      } else {
        x.set(withSpring(0));
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + enter.get() * 0.7,
    transform: [
      { translateX: x.get() },
      { translateY: (1 - enter.get()) * 24 },
      { scale: 0.92 + enter.get() * 0.08 },
      { rotate: `${x.get() / 30}deg` },
    ],
  }));
  const leavingStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: leaveX.get() }, { rotate: `${leaveX.get() / 30}deg` }],
  }));

  if (!question) {
    return (
      <View style={{ flex: 1, borderRadius: 28, backgroundColor: "#331A27", alignItems: "center", justifyContent: "center" }}>
        <QuestionCard category="fun" text="Shuffling your questions…" sceneHeight={0} style={{ opacity: 0.6 }} />
      </View>
    );
  }
  const hint = isHost ? "Swipe when everyone has talked it through" : "Talk it through together";
  return (
    <View style={{ flex: 1 }}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ flex: 1 }, cardStyle]}>
          <QuestionCard category={question.category} text={question.text} counter={counter} sceneHeight={sceneHeight} hint={hint} style={{ flex: 1 }} />
        </Animated.View>
      </GestureDetector>
      {leaving ? (
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, leavingStyle]}>
          <QuestionCard category={leaving.question.category} text={leaving.question.text} sceneHeight={sceneHeight} hint={hint} style={{ flex: 1 }} />
        </Animated.View>
      ) : null}
    </View>
  );
}
