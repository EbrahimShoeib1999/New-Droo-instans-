import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import { uploadStorageFile } from "@/lib/storage-utils";
import type { ApiResponse } from "@/types/api.types";
import {
  buildParticipantKey,
  slugifyChannelName,
  type ChatMessage,
  type ChatAttachment,
  type Conversation,
  type Channel,
  type ChannelVisibility,
  type PresenceStatus,
  type PresenceRecord,
  type TypingRecord,
} from "../types/chat.types";

// --- Backend DTO types ---

interface BackendConversation {
  id: string;
  type: "dm" | "channel";
  memberIds: string[];
  participantKey: string;
  lastMessageAt: string | null;
  lastMessagePreview: string;
  createdBy: string;
  createdAt: string;
  name?: string;
  slug?: string;
  topic?: string;
  visibility?: "public" | "private";
  readOnly?: boolean;
  archivedAt?: string | null;
}

interface BackendMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  messageType: "text" | "file" | "image" | "audio";
  createdAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
  attachments?: BackendAttachment[];
  mentionedUserIds?: string[];
  mentionsEveryone?: boolean;
  parentMessageId?: string | null;
  replyCount?: number;
  lastReplyAt?: string | null;
}

interface BackendAttachment {
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
}

interface BackendPresence {
  userId: string;
  status: PresenceStatus;
  lastSeenAt: string;
}

// --- Mapping functions ---

function mapAttachment(backend: BackendAttachment): ChatAttachment {
  return {
    url: backend.url,
    name: backend.name,
    mimeType: backend.mimeType,
    sizeBytes: backend.sizeBytes,
    durationMs: backend.durationMs,
  };
}

function mapMessage(backend: BackendMessage): ChatMessage {
  return {
    id: backend.id,
    conversationId: backend.conversationId,
    senderId: backend.senderId,
    body: backend.body,
    messageType: backend.messageType,
    createdAt: backend.createdAt,
    editedAt: backend.editedAt,
    deletedAt: backend.deletedAt,
    attachments: backend.attachments?.map(mapAttachment) || [],
    mentionedUserIds: backend.mentionedUserIds || [],
    mentionsEveryone: backend.mentionsEveryone || false,
    parentMessageId: backend.parentMessageId,
    replyCount: backend.replyCount,
    lastReplyAt: backend.lastReplyAt,
  };
}

function mapConversation(backend: BackendConversation): Conversation {
  const conversation: Conversation = {
    id: backend.id,
    type: backend.type,
    memberIds: backend.memberIds,
    participantKey: backend.participantKey,
    lastMessageAt: backend.lastMessageAt,
    lastMessagePreview: backend.lastMessagePreview,
    createdBy: backend.createdBy,
    createdAt: backend.createdAt,
  };

  if (backend.type === "channel") {
    (conversation as Channel).name = backend.name || "";
    (conversation as Channel).slug = backend.slug || "";
    (conversation as Channel).topic = backend.topic;
    (conversation as Channel).visibility = (backend.visibility as ChannelVisibility) || "public";
    (conversation as Channel).readOnly = backend.readOnly || false;
    (conversation as Channel).archivedAt = backend.archivedAt;
  }

  return conversation;
}

function mapPresence(backend: BackendPresence): PresenceRecord {
  return {
    userId: backend.userId,
    status: backend.status,
    lastSeenAt: backend.lastSeenAt,
  };
}

// --- RTK Query API ---

export const chatApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Conversations
    listConversations: builder.query<ApiResponse<Conversation[]>, void>({
      query: () => ({ url: "/chat/conversations" }),
      transformResponse: (response: ApiResponse<BackendConversation[]>) => ({
        ...response,
        data: response.data.map(mapConversation),
      }),
      providesTags: ["Conversation"],
    }),

    listPublicChannels: builder.query<ApiResponse<Channel[]>, void>({
      query: () => ({ url: "/chat/channels/public" }),
      transformResponse: (response: ApiResponse<BackendConversation[]>) => ({
        ...response,
        data: response.data.map((c) => mapConversation(c) as Channel),
      }),
      providesTags: ["Conversation"],
    }),

    createDm: builder.mutation<
      ApiResponse<Conversation>,
      { participantId: string }
    >({
      query: ({ participantId }) => ({
        url: "/chat/conversations/dm",
        method: "POST",
        data: { participantId },
      }),
      transformResponse: (response: ApiResponse<BackendConversation>) => ({
        ...response,
        data: mapConversation(response.data),
      }),
      invalidatesTags: ["Conversation"],
    }),

    createChannel: builder.mutation<
      ApiResponse<Channel>,
      {
        name: string;
        slug?: string;
        topic?: string;
        visibility?: ChannelVisibility;
        readOnly?: boolean;
      }
    >({
      query: (data) => ({
        url: "/chat/channels",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<BackendConversation>) => ({
        ...response,
        data: mapConversation(response.data) as Channel,
      }),
      invalidatesTags: ["Conversation"],
    }),

    joinChannel: builder.mutation<void, { channelId: string }>({
      query: ({ channelId }) => ({
        url: `/chat/channels/${channelId}/join`,
        method: "POST",
      }),
      invalidatesTags: ["Conversation"],
    }),

    leaveChannel: builder.mutation<void, { channelId: string }>({
      query: ({ channelId }) => ({
        url: `/chat/channels/${channelId}/leave`,
        method: "POST",
      }),
      invalidatesTags: ["Conversation"],
    }),

    // Messages
    listMessages: builder.query<
      ApiResponse<ChatMessage[]>,
      { conversationId: string }
    >({
      query: ({ conversationId }) => ({
        url: `/chat/conversations/${conversationId}/messages`,
      }),
      transformResponse: (response: ApiResponse<BackendMessage[]>) => ({
        ...response,
        data: response.data.map(mapMessage),
      }),
      providesTags: (result, _error, { conversationId }) => [
        { type: "Conversation", id: conversationId },
        ...(result?.data.map((m) => ({
          type: "Message" as const,
          id: m.id,
        })) || []),
      ],
    }),

    sendMessage: builder.mutation<
      ApiResponse<ChatMessage>,
      {
        conversationId: string;
        body: string;
        attachments?: ChatAttachment[];
        mentionedUserIds?: string[];
        mentionsEveryone?: boolean;
        parentMessageId?: string | null;
      }
    >({
      query: ({ conversationId, body, attachments, mentionedUserIds, mentionsEveryone, parentMessageId }) => ({
        url: `/chat/conversations/${conversationId}/messages`,
        method: "POST",
        data: {
          body,
          attachments,
          mentionedUserIds,
          mentionsEveryone,
          parentMessageId,
        },
      }),
      transformResponse: (response: ApiResponse<BackendMessage>) => ({
        ...response,
        data: mapMessage(response.data),
      }),
      invalidatesTags: (_result, _error, { conversationId }) => [
        { type: "Conversation", id: conversationId },
        { type: "Message", id: "LIST" },
      ],
    }),

    editMessage: builder.mutation<
      void,
      { messageId: string; body: string }
    >({
      query: ({ messageId, body }) => ({
        url: `/chat/messages/${messageId}`,
        method: "PATCH",
        data: { body },
      }),
      invalidatesTags: (_result, _error, { messageId }) => [
        { type: "Message", id: messageId },
      ],
    }),

    deleteMessage: builder.mutation<void, { messageId: string }>({
      query: ({ messageId }) => ({
        url: `/chat/messages/${messageId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { messageId }) => [
        { type: "Message", id: messageId },
      ],
    }),

    markRead: builder.mutation<void, { conversationId: string }>({
      query: ({ conversationId }) => ({
        url: `/chat/conversations/${conversationId}/read`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, { conversationId }) => [
        { type: "Conversation", id: conversationId },
      ],
    }),

    // Presence
    getPresence: builder.query<ApiResponse<PresenceRecord[]>, void>({
      query: () => ({ url: "/chat/presence" }),
      transformResponse: (response: ApiResponse<BackendPresence[]>) => ({
        ...response,
        data: response.data.map(mapPresence),
      }),
      providesTags: ["Presence"],
    }),

    updatePresence: builder.mutation<
      void,
      { status: PresenceStatus }
    >({
      query: ({ status }) => ({
        url: "/chat/presence",
        method: "PATCH",
        data: { status },
      }),
      invalidatesTags: ["Presence"],
    }),
  }),
});

// Export hooks
export const {
  useListConversationsQuery,
  useListPublicChannelsQuery,
  useCreateDmMutation,
  useCreateChannelMutation,
  useJoinChannelMutation,
  useLeaveChannelMutation,
  useListMessagesQuery,
  useSendMessageMutation,
  useEditMessageMutation,
  useDeleteMessageMutation,
  useMarkReadMutation,
  useGetPresenceQuery,
  useUpdatePresenceMutation,
} = chatApi;

export interface CreateChannelInput {
  name: string;
  topic?: string;
  visibility: ChannelVisibility;
  readOnly?: boolean;
  memberIds?: string[];
}

export const ChannelsService = {
  subscribeToPublicChannels(
    _companyId: string,
    callback: (channels: Conversation[]) => void,
  ): () => void {
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const res = await store
          .dispatch(
            chatApi.endpoints.listPublicChannels.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          )
          .unwrap();
        if (!stopped) {
          const channels = (res.data ?? [])
            .filter((channel) => !channel.archivedAt)
            .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
          callback(channels as Conversation[]);
        }
      } catch {
        return;
      }
    };
    void tick();
    const timer = setInterval(tick, 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  },

  async findBySlug(
    _companyId: string,
    slug: string,
  ): Promise<Conversation | null> {
    const res = await store
      .dispatch(
        chatApi.endpoints.listPublicChannels.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return res.data.find((c) => c.slug === slug) ?? null;
  },

  async createChannel(
    companyId: string,
    _userId: string,
    input: CreateChannelInput,
  ): Promise<string> {
    const name = input.name.trim();
    if (!name) throw new Error("Channel name is required");

    const slug = slugifyChannelName(name);
    if (!slug) throw new Error("Channel name must contain letters or numbers");

    const existing = await ChannelsService.findBySlug(companyId, slug);
    if (existing) throw new Error("A channel with this name already exists");

    const res = await store
      .dispatch(
        chatApi.endpoints.createChannel.initiate({
          name,
          slug,
          topic: input.topic?.trim() ?? "",
          visibility: input.visibility,
          readOnly: input.readOnly === true,
        }),
      )
      .unwrap();
    return res.data.id;
  },

  async joinChannel(
    _companyId: string,
    channelId: string,
    _userId: string,
  ): Promise<void> {
    await store
      .dispatch(chatApi.endpoints.joinChannel.initiate({ channelId }))
      .unwrap();
  },

  async addMembers(
    _companyId: string,
    _channelId: string,
    _userIds: string[],
  ): Promise<void> {
    return Promise.resolve();
  },

  async leaveChannel(
    _companyId: string,
    channelId: string,
    _userId: string,
  ): Promise<void> {
    await store
      .dispatch(chatApi.endpoints.leaveChannel.initiate({ channelId }))
      .unwrap();
  },

  async archiveChannel(
    _companyId: string,
    _channelId: string,
  ): Promise<void> {
    return Promise.resolve();
  },
};

export const ConversationsService = {
  subscribeToInbox(
    _companyId: string,
    _userId: string,
    callback: (conversations: Conversation[]) => void,
  ): () => void {
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const res = await store
          .dispatch(
            chatApi.endpoints.listConversations.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          )
          .unwrap();
        if (!stopped) {
          const conversations = (res.data ?? []).sort((a, b) => {
            const aTime = a.lastMessageAt ?? a.createdAt;
            const bTime = b.lastMessageAt ?? b.createdAt;
            return new Date(bTime).getTime() - new Date(aTime).getTime();
          });
          callback(conversations);
        }
      } catch {
        return;
      }
    };
    void tick();
    const timer = setInterval(tick, 10000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  },

  async findDmByParticipantKey(
    _companyId: string,
    participantKey: string,
  ): Promise<Conversation | null> {
    const res = await store
      .dispatch(
        chatApi.endpoints.listConversations.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return (
      res.data.find(
        (c) => c.type === "dm" && c.participantKey === participantKey,
      ) ?? null
    );
  },

  async findOrCreateDm(
    companyId: string,
    currentUserId: string,
    otherUserId: string,
  ): Promise<Conversation> {
    if (currentUserId === otherUserId) {
      throw new Error("Cannot start a DM with yourself");
    }

    const participantKey = buildParticipantKey(currentUserId, otherUserId);
    const existing = await ConversationsService.findDmByParticipantKey(
      companyId,
      participantKey,
    );
    if (existing) return existing;

    const res = await store
      .dispatch(
        chatApi.endpoints.createDm.initiate({ participantId: otherUserId }),
      )
      .unwrap();
    return res.data;
  },

  async updateLastMessage(
    _companyId: string,
    _conversationId: string,
    _preview: string,
  ): Promise<void> {
    return Promise.resolve();
  },

  subscribeToConversation(
    _companyId: string,
    conversationId: string,
    callback: (conversation: Conversation | null) => void,
  ): () => void {
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const res = await store
          .dispatch(
            chatApi.endpoints.listConversations.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          )
          .unwrap();
        if (!stopped) {
          callback(res.data.find((c) => c.id === conversationId) ?? null);
        }
      } catch {
        return;
      }
    };
    void tick();
    const timer = setInterval(tick, 10000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  },

  async markRead(
    _companyId: string,
    conversationId: string,
    _userId: string,
  ): Promise<void> {
    await store
      .dispatch(chatApi.endpoints.markRead.initiate({ conversationId }))
      .unwrap();
  },

  subscribeToReads(
    _companyId: string,
    _conversationId: string,
    callback: (reads: Record<string, string>) => void,
  ): () => void {
    callback({});
    return () => undefined;
  },

  subscribeToInboxReads(
    _companyId: string,
    _conversationIds: string[],
    _userId: string,
    callback: (reads: Record<string, string>) => void,
  ): () => void {
    callback({});
    return () => undefined;
  },
};

export const TYPING_STALE_MS = 3000;

export const PresenceService = {
  async setPresence(
    _companyId: string,
    _userId: string,
    status: PresenceStatus,
  ): Promise<void> {
    await store
      .dispatch(chatApi.endpoints.updatePresence.initiate({ status }))
      .unwrap();
  },

  subscribeToPresence(
    _companyId: string,
    callback: (presence: Record<string, PresenceRecord>) => void,
  ): () => void {
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const res = await store
          .dispatch(
            chatApi.endpoints.getPresence.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          )
          .unwrap();
        if (!stopped) {
          const map: Record<string, PresenceRecord> = {};
          for (const record of res.data ?? []) {
            map[record.userId] = record;
          }
          callback(map);
        }
      } catch {
        return;
      }
    };
    void tick();
    const timer = setInterval(tick, 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  },

  async setTyping(
    _companyId: string,
    _conversationId: string,
    _userId: string,
  ): Promise<void> {
    return Promise.resolve();
  },

  async clearTyping(
    _companyId: string,
    _conversationId: string,
    _userId: string,
  ): Promise<void> {
    return Promise.resolve();
  },

  subscribeToTyping(
    _companyId: string,
    _conversationId: string,
    callback: (typing: TypingRecord[]) => void,
  ): () => void {
    callback([]);
    return () => undefined;
  },
};

const MAX_CHAT_FILE_BYTES = 25 * 1024 * 1024;
const MAX_CHAT_AUDIO_BYTES = 10 * 1024 * 1024;

const ALLOWED_CHAT_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/x-wav",
  "audio/aac",
  "audio/x-m4a",
  "audio/m4a",
]);

const ALLOWED_CHAT_EXT = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "txt",
  "csv",
  "webm",
  "ogg",
  "mp3",
  "m4a",
  "wav",
  "aac",
]);

export function normalizeMimeType(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase();
  return base || "application/octet-stream";
}

export function isAllowedChatFile(file: File): boolean {
  const mime = normalizeMimeType(file.type);
  if (ALLOWED_CHAT_MIME.has(mime)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_CHAT_EXT.has(ext);
}

function extensionForMime(mimeType: string, fallbackName?: string): string {
  const fromName = fallbackName?.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]+$/.test(fromName)) return fromName;

  const map: Record<string, string> = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/aac": "aac",
    "audio/x-m4a": "m4a",
    "audio/m4a": "m4a",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "application/pdf": "pdf",
  };
  return map[mimeType] ?? "bin";
}

async function uploadBytesToChat(
  companyId: string,
  conversationId: string,
  file: File | Blob,
  options?: { fileName?: string; mimeType?: string },
): Promise<ChatAttachment> {
  const mimeType = normalizeMimeType(
    options?.mimeType || (file instanceof File ? file.type : "") || "application/octet-stream",
  );
  const fileName =
    options?.fileName ||
    (file instanceof File ? file.name : `file.${extensionForMime(mimeType)}`);
  const id = Math.random().toString(36).slice(2, 12);
  const ext = extensionForMime(mimeType, fileName);
  const path = `chat/${companyId}/${conversationId}/${id}.${ext}`;

  const url = await uploadStorageFile(path, file, mimeType);

  return {
    name: fileName,
    url,
    mimeType,
    sizeBytes: file.size,
  };
}

export async function uploadChatFile(
  companyId: string,
  conversationId: string,
  file: File,
): Promise<ChatAttachment> {
  if (!isAllowedChatFile(file)) {
    throw new Error("This file type is not allowed");
  }
  if (file.size > MAX_CHAT_FILE_BYTES) {
    throw new Error("File is too large (max 25MB)");
  }
  return uploadBytesToChat(companyId, conversationId, file);
}

export async function uploadChatAudio(
  companyId: string,
  conversationId: string,
  blob: Blob,
  durationMs: number,
): Promise<ChatAttachment> {
  if (blob.size <= 0) {
    throw new Error("Recording is empty");
  }
  if (blob.size > MAX_CHAT_AUDIO_BYTES) {
    throw new Error("Voice note is too large (max 10MB)");
  }

  const mimeType = normalizeMimeType(
    blob.type?.startsWith("audio/") ? blob.type : "audio/webm",
  );
  const ext = extensionForMime(mimeType);
  const uploaded = await uploadBytesToChat(companyId, conversationId, blob, {
    fileName: `voice-${Date.now()}.${ext}`,
    mimeType,
  });

  return {
    ...uploaded,
    durationMs: Math.max(0, Math.round(durationMs)),
  };
}

export async function uploadChatAttachment(
  companyId: string,
  conversationId: string,
  file: File | Blob,
  options?: { fileName?: string; mimeType?: string },
): Promise<ChatAttachment> {
  return uploadBytesToChat(companyId, conversationId, file, options);
}
