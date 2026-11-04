import { darkTheme, fonts, palette } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useMemo, useRef, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Modal, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, type Id } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { SkeletonMessages } from "../Skeleton";
import { Avatar, IconButton, Text } from "../ui";

type Member = { _id: Id<"profiles">; name: string; avatarUrl: string | null };

/** Room chat. Typing @ lists the people in the room so you can tag them. */
export function ChatSheet({
  open,
  onClose,
  roomId,
  members,
  onlineIds,
  meId,
}: {
  open: boolean;
  onClose: () => void;
  roomId: Id<"rooms">;
  members: Member[];
  onlineIds: Set<string>;
  meId: string;
}) {
  const c = darkTheme;
  const insets = useSafeAreaInsets();
  const messages = useQuery(api.messages.list, { roomId });
  const send = useMutation(api.messages.send);
  const remove = useMutation(api.messages.remove);
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState<Map<string, Id<"profiles">>>(new Map());
  const list = useRef<FlatList>(null);

  const query = /(?:^|\s)@([^\s@]*)$/.exec(text)?.[1];
  const candidates = useMemo(
    () =>
      query === undefined
        ? []
        : members.filter((m) => m._id !== meId && m.name.toLowerCase().startsWith(query.toLowerCase())),
    [query, members, meId],
  );

  const pick = (m: Member) => {
    setText((t) => t.replace(/@([^\s@]*)$/, `@${m.name} `));
    setMentions((prev) => new Map(prev).set(m.name, m._id));
  };

  const submit = async () => {
    const body = text.trim();
    if (!body) return;
    const ids = [...mentions].filter(([name]) => body.includes(`@${name}`)).map(([, id]) => id);
    setText("");
    setMentions(new Map());
    try {
      await send({ roomId, body, mentions: ids });
    } catch (e) {
      setText(body);
      Alert.alert("Couldn't send", errorMessage(e));
    }
  };

  const renderBody = (body: string, mine: boolean) => {
    const parts = body.split(/(@\S+(?:\s\S+)?)/g);
    return (
      <Text color={mine ? c.onPrimary : c.text}>
        {parts.map((part, i) => {
          const tagged = members.some((m) => part.startsWith(`@${m.name}`));
          return tagged ? (
            <Text key={i} variant="bodyStrong" color={mine ? palette.wine : c.highlight}>
              {part}
            </Text>
          ) : (
            part
          );
        })}
      </Text>
    );
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior="padding">
        <Pressable accessibilityLabel="Close chat" onPress={onClose} style={{ position: "absolute", inset: 0 }} />
        <View
          accessibilityViewIsModal
          style={{
            height: "62%",
            backgroundColor: c.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: 18,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16),
            gap: 12,
          }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: "#5a3a48" }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text variant="heading" color={c.text}>
              Chat
            </Text>
            <IconButton name="close" label="Close chat" onPress={onClose} bg={c.bg} color={c.text} />
          </View>
          <FlatList
            ref={list}
            data={messages ?? []}
            keyExtractor={(m) => m._id}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            ListEmptyComponent={
              messages === undefined ? (
                <SkeletonMessages />
              ) : (
                <Text soft color={c.textSoft}>
                  Say hi, or tag someone with @.
                </Text>
              )
            }
            renderItem={({ item }) => (
              <Pressable
                onLongPress={
                  item.mine
                    ? () =>
                        Alert.alert("Delete this message?", undefined, [
                          { text: "Cancel", style: "cancel" },
                          { text: "Delete", style: "destructive", onPress: () => remove({ messageId: item._id }) },
                        ])
                    : undefined
                }
                style={{ flexDirection: item.mine ? "row-reverse" : "row", gap: 10, alignItems: "flex-end" }}
              >
                {!item.mine && item.author ? (
                  <Avatar id={item.author._id} name={item.author.name} url={item.author.avatarUrl} size={30} />
                ) : null}
                <View style={{ maxWidth: "78%", gap: 2, alignItems: item.mine ? "flex-end" : "flex-start" }}>
                  {!item.mine ? (
                    <Text variant="label" color={c.textSoft} style={{ fontSize: 12 }}>
                      {item.author?.name ?? "Someone"}
                    </Text>
                  ) : null}
                  <View style={{ backgroundColor: item.mine ? c.primary : c.bg, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 }}>
                    {renderBody(item.body, item.mine)}
                  </View>
                </View>
              </Pressable>
            )}
          />
          {candidates.length > 0 ? (
            <View style={{ backgroundColor: c.bg, borderRadius: 18, padding: 8 }}>
              <Text variant="label" color={c.textSoft} style={{ paddingHorizontal: 4, paddingBottom: 4 }}>
                People in this room
              </Text>
              {candidates.map((m) => (
                <Pressable
                  key={m._id}
                  accessibilityRole="button"
                  accessibilityLabel={`Tag ${m.name}`}
                  onPress={() => pick(m)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 4 }}
                >
                  <Avatar id={m._id} name={m.name} url={m.avatarUrl} size={30} dot={onlineIds.has(m._id) ? palette.lilac : null} />
                  <Text color={c.text}>{m.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <TextInput
              accessibilityLabel="Message"
              placeholder="Message, or @ to tag someone"
              placeholderTextColor={c.textSoft}
              value={text}
              onChangeText={setText}
              onSubmitEditing={submit}
              returnKeyType="send"
              style={{
                flex: 1,
                height: 48,
                borderRadius: 24,
                borderWidth: 1.5,
                borderColor: palette.lilac,
                backgroundColor: c.bg,
                color: c.text,
                paddingHorizontal: 16,
                fontFamily: fonts.body,
                fontSize: 16,
              }}
            />
            <IconButton name="send" label="Send" onPress={submit} bg={c.primary} color={c.onPrimary} size={48} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
