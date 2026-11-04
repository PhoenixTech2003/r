import { useConvexAuth, useQuery } from "convex/react";
import { Redirect } from "expo-router";
import { api } from "@/lib/api";

/** "/" sends people to the right place for where they are in sign-up. */
export default function Index() {
  const { isAuthenticated } = useConvexAuth();
  const profile = useQuery(api.profiles.me, isAuthenticated ? {} : "skip");
  if (!isAuthenticated) return <Redirect href="/welcome" />;
  if (profile === undefined) return null;
  return <Redirect href={profile ? "/home" : "/profile-setup"} />;
}
