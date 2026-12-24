"use client";

import { CATEGORY_IDS, type CategoryId } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CategoryTile } from "@/components/category";
import { showDialog, showError } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { Skeleton } from "@/components/Skeleton";
import { Button, Field, Loading, Screen, Segmented, Text, Toggle, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { buildSearchParams } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";

function CustomMixContent() {
  const c = useColors();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invite = searchParams.get("invite") ?? undefined;
  const saved = useQuery(api.customGames.list);
  const create = useMutation(api.customGames.create);
  const removeGame = useMutation(api.customGames.remove);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<CategoryId[]>([]);
  const [save, setSave] = useState(true);
  const [busy, setBusy] = useState(false);

  const toggle = (id: CategoryId) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const next = async () => {
    if (picked.length < 2 || busy) return;
    setBusy(true);
    try {
      const customGameId = save
        ? await create({ name: name.trim() || "My mix", categories: picked })
        : undefined;
      router.push(
        `/game-settings${buildSearchParams({
          mode: "custom",
          categories: picked.join(","),
          customGameId,
          name: name.trim() || "Custom mix",
          invite,
        })}`,
      );
    } catch (e) {
      showError("Couldn't save your mix", e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="New game" onBack={() => router.back()} />
      <Segmented
        value="custom"
        onChange={(v) => {
          if (v === "standard") {
            router.replace(`/new-game${buildSearchParams({ invite })}`);
          }
        }}
        options={[
          { value: "standard", label: "One category" },
          { value: "custom", label: "Custom mix" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-4 pb-2">
        {saved === undefined ? (
          <div className="flex gap-2" aria-label="Loading saved mixes" role="status">
            <Skeleton width={110} height={44} radius={22} />
            <Skeleton width={90} height={44} radius={22} />
          </div>
        ) : null}
        {saved && saved.length > 0 ? (
          <div className="flex flex-col gap-2">
            <Text variant="bodyStrong">Your saved mixes</Text>
            <div className="flex flex-wrap gap-2">
              {saved.map((g) => (
                <div
                  key={g._id}
                  className="inline-flex h-11 items-center rounded-full pl-4 pr-1.5"
                  style={{ backgroundColor: c.surface }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        `/game-settings${buildSearchParams({
                          mode: "custom",
                          categories: g.categories.join(","),
                          customGameId: g._id,
                          name: g.name,
                          invite,
                        })}`,
                      )
                    }
                    className="h-full cursor-pointer pr-1 text-[14px] font-semibold"
                    style={{ color: c.text }}
                  >
                    {g.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${g.name}`}
                    title={`Delete ${g.name}`}
                    onClick={() =>
                      showDialog(`Delete "${g.name}"?`, undefined, [
                        { label: "Cancel", kind: "cancel" },
                        {
                          label: "Delete",
                          kind: "destructive",
                          onPress: () =>
                            void removeGame({ id: g._id }).catch((e) =>
                              showError("Couldn't delete mix", e),
                            ),
                        },
                      ])
                    }
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-75"
                  >
                    <Icon name="close" size={14} color={c.textSoft} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <Field label="Name this mix" value={name} onChangeText={setName} placeholder="Date night" />

        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORY_IDS.map((id) => (
            <CategoryTile
              key={id}
              category={id}
              selected={picked.includes(id)}
              onPress={() => toggle(id)}
              ringColor={c.text}
              bgColor={c.bg}
            />
          ))}
        </div>

        <Toggle label="Save for later" value={save} onChange={setSave} />
        <Text variant="small" soft>
          {picked.length < 2
            ? "Pick at least two categories."
            : `${picked.length} categories picked. Questions are spread evenly across them.`}
        </Text>
      </div>
      <div className="sticky bottom-0 pt-2 pb-2" style={{ backgroundColor: c.bg }}>
        <Button
          title="Next"
          disabled={picked.length < 2}
          loading={busy}
          className="w-full"
          onPress={() => void next()}
        />
      </div>
    </Screen>
  );
}

export default function CustomMixPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CustomMixContent />
    </Suspense>
  );
}
