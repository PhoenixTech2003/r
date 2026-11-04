import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Pressable } from "react-native";
import { useColors } from "@/theme/ThemeProvider";
import { Icon } from "./Icon";
import { Text } from "./ui";

export type PickedImage = { uri: string; mimeType: string };

export function AvatarPicker({
  value,
  onChange,
  size = 112,
}: {
  value: string | null;
  onChange: (img: PickedImage) => void;
  size?: number;
}) {
  const c = useColors();
  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (asset) onChange({ uri: asset.uri, mimeType: asset.mimeType ?? "image/jpeg" });
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? "Change photo" : "Add photo"}
      onPress={pick}
      style={{
        alignSelf: "center",
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: value ? 0 : 2,
        borderStyle: "dashed",
        borderColor: c.accent,
        backgroundColor: c.surface,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        overflow: "hidden",
      }}
    >
      {value ? (
        <Image source={{ uri: value }} style={{ width: size, height: size }} />
      ) : (
        <>
          <Icon name="camera" size={26} color={c.text} />
          <Text variant="label">Add photo</Text>
        </>
      )}
    </Pressable>
  );
}
