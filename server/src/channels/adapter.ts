// Design and developed by https://www.mydesignnexus.in/
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDbSync } from "../../db";
import { messages, outboxMessages } from "../../../drizzle/schema";
import type { DeliveryChannel } from "../../../shared/swagata";

export interface OutboundChannelMessage {
  orgId: string | null;
  channel: DeliveryChannel;
  to: string;
  subject?: string | null;
  body: string;
  relatedType?: string | null;
  relatedId?: string | null;
  messageId?: string | null;
}

export interface ChannelAdapter {
  readonly channel: DeliveryChannel;
  send(msg: OutboundChannelMessage): Promise<{ outboxId: string }>;
}

class SimulatedChannelAdapter implements ChannelAdapter {
  constructor(public readonly channel: DeliveryChannel) {}

  async send(msg: OutboundChannelMessage): Promise<{ outboxId: string }> {
    const db = getDbSync();
    const outboxId = crypto.randomUUID();
    await db.insert(outboxMessages).values({
      id: outboxId,
      orgId: msg.orgId,
      channel: this.channel,
      to: msg.to,
      subject: msg.subject ?? null,
      body: msg.body,
      relatedType: msg.relatedType ?? null,
      relatedId: msg.relatedId ?? null,
    });

    // Simulate realistic delivery ticks on chat/WhatsApp messages
    if (msg.messageId && process.env.NODE_ENV !== "test") {
      const targetId = msg.messageId;
      setTimeout(() => {
        getDbSync()
          .update(messages)
          .set({ deliveryStatus: "delivered" })
          .where(eq(messages.id, targetId))
          .catch(() => {});
      }, 900);
      setTimeout(() => {
        getDbSync()
          .update(messages)
          .set({ deliveryStatus: "read" })
          .where(eq(messages.id, targetId))
          .catch(() => {});
      }, 2800);
    }

    return { outboxId };
  }
}

export const SimulatedWhatsApp = new SimulatedChannelAdapter("whatsapp");
export const SimulatedSms = new SimulatedChannelAdapter("sms");
export const SimulatedEmail = new SimulatedChannelAdapter("email");
export const WebChat = new SimulatedChannelAdapter("web_chat");

const adapterMap: Record<DeliveryChannel, ChannelAdapter> = {
  whatsapp: SimulatedWhatsApp,
  sms: SimulatedSms,
  email: SimulatedEmail,
  web_chat: WebChat,
};

export function getChannelAdapter(channel: DeliveryChannel): ChannelAdapter {
  return adapterMap[channel] ?? WebChat;
}
