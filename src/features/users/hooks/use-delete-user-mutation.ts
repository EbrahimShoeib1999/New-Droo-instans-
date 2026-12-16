import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UsersService } from "../api/users-api";
import { useCompany } from "@/features/companies/context/company-context";
import { toast } from "sonner";
import { store } from "@/app/store";
import { baseApi } from "@/api/base-api";

export function useDeleteUserMutation() {
  const queryClient = useQueryClient();
  const { companyId } = useCompany();

  return useMutation({
    mutationFn: async ({ userId, email }: { userId: string; email?: string }) => {
      await UsersService.deleteUser(companyId!, userId, email);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      if (companyId) {
        store.dispatch(
          baseApi.util.invalidateTags([
            { type: "Employee", id: `${companyId}:LIST` },
          ]),
        );
        queryClient.invalidateQueries({ queryKey: ["invites"] });
      }
      toast.success("تم حذف المستخدم وكافة بياناته من فيربيس بنجاح 🗑️");
    },
    onError: (err: any) => {
      toast.error(err.message || "فشل حذف المستخدم من فيربيس");
    },
  });
}

export function useDeleteUserByEmailMutation() {
  const queryClient = useQueryClient();
  const { companyId } = useCompany();

  return useMutation({
    mutationFn: async (email: string) => {
      return await UsersService.deleteUserByEmail(companyId!, email);
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      if (companyId) {
        store.dispatch(
          baseApi.util.invalidateTags([
            { type: "Employee", id: `${companyId}:LIST` },
          ]),
        );
        queryClient.invalidateQueries({ queryKey: ["invites"] });
      }
      toast.success(`تم حذف المستخدم صاحب البريد وحذف (${count}) سجلات مرتبطة من فيربيس بنجاح 🗑️`);
    },
    onError: (err: any) => {
      toast.error(err.message || "فشل حذف المستخدم بالبريد الإلكتروني");
    },
  });
}
