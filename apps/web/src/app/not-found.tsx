"use client";

import { useRouter } from "next/navigation";
import { Button, Screen, Text } from "@/components/ui";

export default function NotFound() {
  const router = useRouter();
  return (
    <Screen className="justify-center">
      <div className="flex flex-col gap-3">
        <Text variant="title">Page not found</Text>
        <Text soft>The screen you’re looking for doesn’t exist or may have moved.</Text>
        <div className="pt-2">
          <Button title="Back to home" onPress={() => router.replace("/")} />
        </div>
      </div>
    </Screen>
  );
}
