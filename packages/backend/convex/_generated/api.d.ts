/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agora from "../agora.js";
import type * as auth from "../auth.js";
import type * as customGames from "../customGames.js";
import type * as deck from "../deck.js";
import type * as fallback from "../fallback.js";
import type * as friends from "../friends.js";
import type * as http from "../http.js";
import type * as lib from "../lib.js";
import type * as messages from "../messages.js";
import type * as notify from "../notify.js";
import type * as presence from "../presence.js";
import type * as profiles from "../profiles.js";
import type * as puzzleHelpers from "../puzzleHelpers.js";
import type * as puzzles from "../puzzles.js";
import type * as rooms from "../rooms.js";
import type * as webPush from "../webPush.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agora: typeof agora;
  auth: typeof auth;
  customGames: typeof customGames;
  deck: typeof deck;
  fallback: typeof fallback;
  friends: typeof friends;
  http: typeof http;
  lib: typeof lib;
  messages: typeof messages;
  notify: typeof notify;
  presence: typeof presence;
  profiles: typeof profiles;
  puzzleHelpers: typeof puzzleHelpers;
  puzzles: typeof puzzles;
  rooms: typeof rooms;
  webPush: typeof webPush;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
};
