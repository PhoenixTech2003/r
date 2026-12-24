"use client";

import { useRouter } from "next/navigation";
import { Scene } from "@/components/category";
import { Button, Screen, Text } from "@/components/ui";

export default function WelcomePage() {
  const router = useRouter();

  return (
    <Screen>
      <div className="font-display mt-2 text-[96px] leading-[96px]">R</div>
      <Scene id="fun" height={240} />
      <div className="flex flex-col gap-2.5">
        <Text variant="display" as="h1">
          Questions that bring you closer
        </Text>
        <Text soft as="p">
          Play with up to 3 friends or your partner over video, one question at a time.
        </Text>
      </div>
      <div className="mt-auto flex flex-col gap-3 pb-2">
        <Button title="Create account" onPress={() => router.push("/sign-up")} />
        <Button title="Sign in" kind="outline" onPress={() => router.push("/sign-in")} />
      </div>
    </Screen>
  );
}
