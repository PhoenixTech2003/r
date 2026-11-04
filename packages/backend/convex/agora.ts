"use node";

import { RtcRole, RtcTokenBuilder } from "agora-token";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action } from "./_generated/server";

const TOKEN_TTL_SECONDS = 2 * 60 * 60;

/** A short-lived Agora token for one room's channel. Only room members get one. */
export const token = action({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }): Promise<{ appId: string; channel: string; uid: number; token: string }> => {
    const { channel, uid } = await ctx.runQuery(internal.rooms.agoraAccess, { roomId });
    const appId = process.env.AGORA_APP_ID;
    const certificate = process.env.AGORA_APP_CERTIFICATE;
    if (!appId || !certificate) throw new Error("AGORA_APP_ID and AGORA_APP_CERTIFICATE must be set");
    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      certificate,
      channel,
      uid,
      RtcRole.PUBLISHER,
      TOKEN_TTL_SECONDS,
      TOKEN_TTL_SECONDS,
    );
    return { appId, channel, uid, token };
  },
});
