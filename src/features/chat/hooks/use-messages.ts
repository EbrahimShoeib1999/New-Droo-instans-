import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import {
  useListMessagesQuery,
  useSendMessageMutation,
  useEditMessageMutation,
  useDeleteMessageMutation,
} from "../api/chat-api";
import {
  inferMessageType,
  type ChatAttachment,
  type ChatMessage,
} from "../types/chat.types";

export interface SendMessageInput {
  body: string;
  options?: {
    mentionedUserIds?: string[];
    mentionsEveryone?: boolean;
    parentMessageId?: string | null;
    attachments?: ChatAttachment[];
  };
  files?: File[];
  audio?: { blob: Blob; durationMs: number };
}

function isPendingId(id: string) {
  return id.startsWith("pending-");
}

/** Keep optimistic rows until a matching server message lands. */
function mergeServerMessages(
  serverItems: ChatMessage[],
  previous: ChatMessage[]
): ChatMessage[] {
  const pending = previous.filter((message) => isPendingId(message.id));
  if (!pending.length) return serverItems;

  const stillPending = pending.filter((local) => {
    const localUrl = local.attachments?.[0]?.url;
    if (
      localUrl &&
      !localUrl.startsWith("blob:") &&
      serverItems.some((remote) =>
        remote.attachments?.some((file) => file.url === localUrl)
      )
    ) {
      return false;
    }

    const localTime = new Date(local.createdAt).getTime();
    const matched = serverItems.some((remote) => {
      if (remote.senderId !== local.senderId) return false;
      if (remote.messageType !== local.messageType) return false;
      const remoteTime = new Date(remote.createdAt).getTime();
      return Math.abs(remoteTime - localTime) < 120_000;
    });
    return !matched;
  });

  return [...serverItems, ...stillPending];
}

export function useMessages(conversationId: string | undefined) {
  const { companyId } = useCompany();
  const userId = useAuthStore((s) => s.user?.id);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const { data: messagesData, isLoading } = useListMessagesQuery(
    { conversationId: conversationId! },
    { skip: !conversationId, pollingInterval: 5000 }
  );

  useEffect(() => {
    if (messagesData?.data) {
      setMessages((prev) => mergeServerMessages(messagesData.data, prev));
    }
  }, [messagesData]);

  const sendMessageMutation = useSendMessageMutation();
  const editMessageMutation = useEditMessageMutation();
  const deleteMessageMutation = useDeleteMessageMutation();

  const sendMutation = useMutation({
    mutationFn: async (input: string | SendMessageInput) => {
      if (!companyId || !conversationId || !userId) {
        throw new Error("Missing chat context");
      }

      const payload: SendMessageInput =
        typeof input === "string" ? { body: input } : input;

      const body = payload.body.trim();
      const pendingId = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const parentMessageId = payload.options?.parentMessageId ?? null;
      let localObjectUrl: string | null = null;

      const attachments: ChatAttachment[] = [
        ...(payload.options?.attachments ?? []),
      ];

      if (payload.audio && !parentMessageId) {
        localObjectUrl = URL.createObjectURL(payload.audio.blob);
        const previewUrl = localObjectUrl;
        setMessages((prev) => [
          ...prev,
          {
            id: pendingId,
            conversationId,
            senderId: userId,
            body,
            messageType: "audio",
            createdAt: new Date().toISOString(),
            attachments: [
              {
                url: previewUrl,
                name: `voice-${Date.now()}.webm`,
                mimeType: payload.audio!.blob.type?.startsWith("audio/")
                  ? payload.audio!.blob.type.split(";")[0] || "audio/webm"
                  : "audio/webm",
                sizeBytes: payload.audio!.blob.size,
                durationMs: Math.max(0, Math.round(payload.audio!.durationMs)),
              },
            ],
            mentionedUserIds: payload.options?.mentionedUserIds ?? [],
            mentionsEveryone: payload.options?.mentionsEveryone === true,
            parentMessageId: null,
            replyCount: 0,
            lastReplyAt: null,
          },
        ]);
      }

      try {
        const messageType = inferMessageType(attachments);

        if (!payload.audio && !parentMessageId) {
          setMessages((prev) => [
            ...prev,
            {
              id: pendingId,
              conversationId,
              senderId: userId,
              body,
              messageType,
              createdAt: new Date().toISOString(),
              attachments,
              mentionedUserIds: payload.options?.mentionedUserIds ?? [],
              mentionsEveryone: payload.options?.mentionsEveryone === true,
              parentMessageId: null,
              replyCount: 0,
              lastReplyAt: null,
            },
          ]);
        }

        await sendMessageMutation[0]({
          conversationId,
          body,
          attachments,
          mentionedUserIds: payload.options?.mentionedUserIds,
          mentionsEveryone: payload.options?.mentionsEveryone,
          parentMessageId,
        }).unwrap();

        if (!parentMessageId) {
          setMessages((prev) =>
            prev.map((message) =>
              message.id === pendingId
                ? { ...message, attachments, messageType }
                : message
            )
          );
        }

        return pendingId;
      } catch (error) {
        setMessages((prev) => prev.filter((message) => message.id !== pendingId));
        console.error("sendMessage failed", error);
        throw error;
      } finally {
        if (localObjectUrl) {
          const url = localObjectUrl;
          window.setTimeout(() => URL.revokeObjectURL(url), 2500);
        }
      }
    },
  });

  return {
    messages,
    isLoading,
    sendMessage: sendMutation.mutateAsync,
    isSending: sendMutation.isPending,
    editMessage: ({ messageId, body }: { messageId: string; body: string }) =>
      editMessageMutation[0]({ messageId, body }).unwrap(),
    deleteMessage: (messageId: string) =>
      deleteMessageMutation[0]({ messageId }).unwrap(),
  };
}

export function useThread(
  conversationId: string | undefined,
  parentMessageId: string | undefined
) {
  const [replies, setReplies] = useState<ChatMessage[]>([]);

  const { data: messagesData } = useListMessagesQuery(
    { conversationId: conversationId! },
    { skip: !conversationId || !parentMessageId }
  );

  useEffect(() => {
    if (messagesData?.data) {
      setReplies(messagesData.data.filter(m => m.parentMessageId === parentMessageId));
    }
  }, [messagesData, parentMessageId]);

  return { replies, isLoading: false };
}
