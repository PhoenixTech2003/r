"use client";

import { useRouter } from "next/navigation";
import { Scene } from "@/components/category";
import { AuthScreen } from "@/components/AuthScreen";
import { Button, Text } from "@/components/ui";

export default function WelcomePage() {
  const router = useRouter();

  return (
    <AuthScreen>
      <div className="font-display mt-2 text-[96px] leading-[96px] lg:mt-0 lg:mb-6 lg:text-7xl">R</div>
      <div className="lg:hidden">
        <Scene id="fun" height={240} />
      </div>
      <div className="flex flex-col gap-2.5 lg:gap-6">
        <Text variant="display" as="h1" className="lg:text-[clamp(3rem,5vw,4.5rem)] lg:leading-[1.08]">
          Questions that bring you closer
        </Text>
        <Text soft as="p" className="lg:max-w-sm lg:text-xl">
          Play with up to 3 friends or your partner over video, one question at a time.
        </Text>
      </div>
      <div className="mt-auto flex flex-col gap-3 pb-2 lg:mt-4 lg:flex-row lg:[&>button]:min-w-40">
        <Button title="Create account" onPress={() => router.push("/sign-up")} />
        <Button title="Sign in" kind="outline" onPress={() => router.push("/sign-in")} />
      </div>
    </AuthScreen>
  );
}
