import { CATEGORIES, DEPTH_LABEL, fonts, type CategoryId } from "@r/shared";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { CategoryIcon, Icon } from "./Icon";
import { SCENES, type SceneId } from "./scenes";
import { Text } from "./ui";

export function Scene({ id, width, height }: { id: SceneId; width?: number | `${number}%`; height: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={SCENES[id]} width={width ?? "100%"} height={height} preserveAspectRatio="xMidYMax meet" />
    </View>
  );
}

export function DepthMeter({ category }: { category: CategoryId }) {
  const { depth, ink } = CATEGORIES[category];
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
      accessibilityLabel={`Depth: ${DEPTH_LABEL[depth]}`}
    >
      <View style={{ flexDirection: "row", gap: 3 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ width: 14, height: 5, borderRadius: 3, backgroundColor: ink, opacity: i < depth ? 1 : 0.28 }} />
        ))}
      </View>
      <Text variant="label" color={ink} style={{ fontSize: 12 }}>
        {DEPTH_LABEL[depth]}
      </Text>
    </View>
  );
}

function Check({ ink, bg }: { ink: string; bg: string }) {
  return (
    <View
      style={{
        position: "absolute",
        top: 12,
        left: 12,
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: ink,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name="check" size={16} color={bg} strokeWidth={3} />
    </View>
  );
}

/** Wide card for the category picker: name, description and depth on the left, the scene on the right. */
export function CategoryRow({
  category,
  selected,
  onPress,
  ringColor,
  bgColor,
}: {
  category: CategoryId;
  selected: boolean;
  onPress: () => void;
  ringColor: string;
  bgColor: string;
}) {
  const c = CATEGORIES[category];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${c.name}. ${c.short}`}
      onPress={onPress}
      style={{
        height: 150,
        borderRadius: 24,
        backgroundColor: c.color,
        flexDirection: "row",
        overflow: "hidden",
        borderWidth: 3,
        borderColor: selected ? ringColor : "transparent",
      }}
    >
      <View style={{ flex: 1, justifyContent: "flex-end", gap: 6, padding: 14, paddingTop: selected ? 44 : 14 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 24 }} color={c.ink}>
          {c.name}
        </Text>
        <Text variant="small" color={c.ink} style={{ fontSize: 13, lineHeight: 18 }}>
          {c.short}
        </Text>
        <DepthMeter category={category} />
      </View>
      <View style={{ width: 150, justifyContent: "flex-end", paddingRight: 6, paddingBottom: 4 }}>
        <Scene id={category} width={146} height={112} />
      </View>
      {selected ? <Check ink={c.ink} bg={bgColor} /> : null}
    </Pressable>
  );
}

/** Square tile for the custom mix grid. */
export function CategoryTile({
  category,
  selected,
  onPress,
  ringColor,
  bgColor,
  style,
}: {
  category: CategoryId;
  selected: boolean;
  onPress: () => void;
  ringColor: string;
  bgColor: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = CATEGORIES[category];
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={c.name}
      onPress={onPress}
      style={[
        {
          height: 168,
          borderRadius: 22,
          backgroundColor: c.color,
          padding: 10,
          paddingBottom: 12,
          justifyContent: "space-between",
          borderWidth: 3,
          borderColor: selected ? ringColor : "transparent",
          overflow: "hidden",
        },
        style,
      ]}
    >
      <Scene id={category} height={86} />
      <View style={{ gap: 5, paddingHorizontal: 2 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 16, lineHeight: 19 }} color={c.ink}>
          {c.name}
        </Text>
        <DepthMeter category={category} />
      </View>
      {selected ? <Check ink={c.ink} bg={bgColor} /> : null}
    </Pressable>
  );
}

export function QuestionCard({
  category,
  text,
  counter,
  hint,
  sceneHeight = 90,
  style,
}: {
  category: CategoryId;
  text: string;
  counter?: string;
  hint?: string;
  sceneHeight?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = CATEGORIES[category];
  return (
    <View
      style={[
        { backgroundColor: c.color, borderRadius: 28, padding: 22, gap: 12, justifyContent: "space-between" },
        style,
      ]}
      accessible
      accessibilityLabel={`${c.name}. ${text}`}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <CategoryIcon category={category} color={c.ink} />
          <Text variant="label" color={c.ink}>
            {c.name}
          </Text>
        </View>
        {counter ? (
          <Text variant="label" color={c.ink}>
            {counter}
          </Text>
        ) : null}
      </View>
      {sceneHeight > 0 ? <Scene id={category} height={sceneHeight} /> : null}
      <Text
        style={{ fontFamily: fonts.display, fontSize: 23, lineHeight: 28, flexShrink: 1 }}
        color={c.ink}
        numberOfLines={8}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {text}
      </Text>
      {hint ? (
        <Text variant="small" color={c.ink} style={{ opacity: 0.8 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
