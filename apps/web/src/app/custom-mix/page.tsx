"use client";

import { CATEGORY_IDS, type CategoryId } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CategoryPicker } from "@/components/CategoryPicker";
import { CategoryTile } from "@/components/category";
import { showDialog, showError } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { Skeleton } from "@/components/Skeleton";
import { Field, Loading, Text, Toggle } from "@/components/ui";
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
    <CategoryPicker
      mode="custom"
      invite={invite}
      disabled={picked.length < 2}
      busy={busy}
      onNext={() => void next()}
    >
      <div className="flex flex-1 flex-col gap-4 pb-2 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:grid-rows-[auto_auto_auto_1fr] lg:items-start lg:gap-x-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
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
                  className="inline-flex min-h-11 max-w-full items-center rounded-full pl-4 pr-1.5"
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
                    className="min-h-11 cursor-pointer pr-1 wrap-anywhere text-[14px] font-semibold"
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

        <div className="grid grid-cols-2 gap-2.5 lg:col-start-1 lg:row-span-4 lg:row-start-1 lg:grid-cols-4 lg:gap-4">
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
    </CategoryPicker>
  );
}

export default function CustomMixPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CustomMixContent />
    </Suspense>
  );
}
