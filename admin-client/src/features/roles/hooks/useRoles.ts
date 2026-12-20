import { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { rolesApi } from '../api/index';
import { CreateAdminAccountPayload, RolesResponse } from '../types';
import { useConfirm } from '@/shared/ui/ConfirmDialog';

export const ADMIN_ROLES_QUERY_KEY = ['admin', 'roles'] as const;

export const useRoles = () => {
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [assigningAdminId, setAssigningAdminId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [isCreateAccountModalOpen, setIsCreateAccountModalOpen] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [createAdminError, setCreateAdminError] = useState<string | null>(null);

  const query = useQuery<RolesResponse>({
    queryKey: ADMIN_ROLES_QUERY_KEY,
    queryFn: () => rolesApi.getRoles(),
  });

  useEffect(() => {
    if (query.isError) {
      setError((query.error as any)?.response?.data?.message || 'Failed to load security roles');
    } else if (query.isSuccess) {
      setError(null);
    }
  }, [query.isError, query.isSuccess, query.error]);

  const loadRoles = useCallback(
    async (_isManual = false) => {
      setError(null);
      await query.refetch();
    },
    [query],
  );

  const handleAssign = async (adminId: string, roleId: string) => {
    setAssigningAdminId(adminId);
    setSuccess(null);
    try {
      await rolesApi.assignRole(adminId, roleId);
      setSuccess('Security role assigned.');
      await query.refetch();
    } catch (err: any) {
      console.error('Failed to assign role:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to assign role');
    } finally {
      setAssigningAdminId(null);
    }
  };

  const handleCreateRole = async (name: string, description?: string) => {
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await rolesApi.createRole({
        name: name.trim().toUpperCase().replace(/\s+/g, '_'),
        description: description?.trim() || undefined,
      });
      setIsModalOpen(false);
      setSuccess('Custom security role created.');
      await query.refetch();
    } catch (err: any) {
      console.error('Failed to create role:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to create role');
    } finally {
      setCreating(false);
    }
  };

  const handleCreateAdmin = async (payload: CreateAdminAccountPayload): Promise<boolean> => {
    setCreatingAdmin(true);
    setCreateAdminError(null);
    setError(null);
    setSuccess(null);
    try {
      await rolesApi.createAdmin(payload);
      setIsCreateAccountModalOpen(false);
      setSuccess(
        `Account "${payload.username || payload.email}" (${payload.role === 'TEACHER' ? 'Teacher reviewer' : payload.role}) provisioned.`,
      );
      await query.refetch();
      return true;
    } catch (err: any) {
      console.error('Failed to create admin account:', err);
      const message =
        err?.response?.data?.message || err?.message || 'Failed to create administrator account';
      setCreateAdminError(message);
      return false;
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleUpdateAdminEmail = async (id: string, email: string): Promise<boolean> => {
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid email address.');
      return false;
    }
    setAssigningAdminId(id);
    setError(null);
    setSuccess(null);
    try {
      await rolesApi.updateAdmin(id, { email: trimmed });
      setSuccess(`Updated account email to "${trimmed}".`);
      await query.refetch();
      return true;
    } catch (err: any) {
      console.error('Failed to update admin email:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to update admin email');
      return false;
    } finally {
      setAssigningAdminId(null);
    }
  };

  const handleDeleteAdmin = async (id: string, label: string): Promise<void> => {
    const confirmed = await confirm({
      title: `Remove “${label}”?`,
      description: 'This immediately revokes their admin access and Google SSO login.',
      confirmLabel: 'Remove account',
    });
    if (!confirmed) return;

    setAssigningAdminId(id);
    setError(null);
    setSuccess(null);
    try {
      await rolesApi.deleteAdmin(id);
      setSuccess(`Removed admin account "${label}".`);
      await query.refetch();
    } catch (err: any) {
      console.error('Failed to delete admin account:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to delete admin account');
    } finally {
      setAssigningAdminId(null);
    }
  };

  return {
    data: query.data ?? null,
    loading: query.isPending,
    refreshing: query.isFetching && !query.isPending,
    error,
    setError,
    success,
    setSuccess,
    assigningAdminId,
    isModalOpen,
    setIsModalOpen,
    creating,
    isCreateAccountModalOpen,
    setIsCreateAccountModalOpen,
    creatingAdmin,
    createAdminError,
    setCreateAdminError,
    loadRoles,
    handleAssign,
    handleCreateRole,
    handleCreateAdmin,
    handleUpdateAdminEmail,
    handleDeleteAdmin,
  };
};
