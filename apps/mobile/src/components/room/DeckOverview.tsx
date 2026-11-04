import { CATEGORIES, darkTheme, fonts, type CategoryId } from "@r/shared";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IconButton, Text } from "../ui";

type Q = { _id: string; index: number; text: string; category: CategoryId; answered: boolean };

/** Every card shown so far. The host taps one to take everyone back to it. */
export function DeckOverview({
  open,
  onClose,
  title,
  questions,
  currentIndex,
  questionLimit,
  onPick,
  memberCount,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  questions: Q[];
  currentIndex: number;
  questionLimit: number;
  onPick: (index: number) => void;
  memberCount: number;
}) {
  const c = darkTheme;
  const remaining = questionLimit - questions.length;
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flex: 1, padding: 20, gap: 18 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <IconButton name="back" label="Back to game" onPress={onClose} bg={c.surface} color={c.text} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 14 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} />
              <Text variant="label" color={c.text}>
                Call still on, {memberCount} {memberCount === 1 ? "person" : "people"}
              </Text>
            </View>
          </View>
          <View style={{ gap: 4 }}>
            <Text variant="title" color={c.text}>
              {title}
            </Text>
            <Text color={c.textSoft}>
              Question {currentIndex + 1} of {questionLimit}. Tap a card to take everyone back to it.
            </Text>
          </View>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            {questions.map((q) => {
              const now = q.index === currentIndex;
              const cat = CATEGORIES[q.category];
              return (
                <Pressable
                  key={q._id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: now }}
                  onPress={() => {
                    onPick(q.index);
                    onClose();
                  }}
                  style={{
                    flexDirection: "row",
                    gap: 14,
                    padding: 16,
                    borderRadius: 20,
                    backgroundColor: now ? cat.color : c.bg,
                    borderWidth: now ? 0 : 1.5,
                    borderColor: c.surface,
                  }}
                >
                  <Text style={{ fontFamily: fonts.display, fontSize: 22, minWidth: 24 }} color={now ? cat.ink : c.text}>
                    {q.index + 1}
                  </Text>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text color={now ? cat.ink : c.text}>{q.text}</Text>
                    <Text variant="label" color={now ? cat.ink : c.textSoft}>
                      {now ? "Showing now" : "Talked through. Tap to go back"}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {remaining > 0 ? (
              <View style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "#5a3a48", borderRadius: 20, padding: 16 }}>
                <Text color={c.textSoft}>
                  {remaining} more {remaining === 1 ? "question" : "questions"}, revealed one at a time
                </Text>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
