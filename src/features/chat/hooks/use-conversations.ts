import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import { useListConversationsQuery } from "../api/chat-api";

export function useConversations(enabled = true) {
  const { companyId } = useCompany();
  const userId = useAuthStore((s) => s.user?.id);

  const { data: conversationsData, isLoading } = useListConversationsQuery(undefined, {
    skip: !enabled || !companyId || !userId,
    refetchOnMountOrArgChange: true,
    refetchOnWindowFocus: true,
    pollingInterval: 10000, // Poll every 10 seconds for real-time-like updates
  });

  const conversations = conversationsData?.data ?? [];
  const reads: Record<string, string> = {}; // TODO: Implement read tracking via API

  return { conversations, reads, isLoading, companyId, userId };
}

export function useConversation(conversationId: string | undefined) {
  const { companyId } = useCompany();
  const conversations = useListConversationsQuery(undefined, {
    skip: !conversationId,
    refetchOnMountOrArgChange: true,
    refetchOnWindowFocus: true,
    pollingInterval: 10000,
  });

  const conversation = conversations.data?.data?.find((c) => c.id === conversationId) || null;
  const isLoading = conversations.isLoading;

  return { conversation, isLoading, companyId };
}
