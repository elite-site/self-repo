import React from 'react';
import { RefreshCw, Plus, CheckCircle, AlertCircle, Key, Lock, UserPlus } from 'lucide-react';
import { useRoles } from '../hooks/useRoles';
import { RolesCardsGrid } from '../components/RolesCardsGrid';
import { PermissionsMatrixTable } from '../components/PermissionsMatrixTable';
import { AdminAccountsTable } from '../components/AdminAccountsTable';
import { CreateRoleModal } from '../components/CreateRoleModal';
import { CreateAdminAccountModal } from '../components/CreateAdminAccountModal';
import { useOptionalAuth } from '@/context/AuthContext';
import { isSuperAdmin } from '@/shared/lib/roles';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { BentoCard, CountUpNumber, KineticHeading, MorphActionButton } from '@/shared/motion';
import type { AdminUser } from '@/types';

export interface RolesPermissionsPageProps {
  currentUser?: AdminUser | null;
}

export const RolesPermissionsPage: React.FC<RolesPermissionsPageProps> = ({ currentUser }) => {
  const auth = useOptionalAuth();
  const effectiveUser = currentUser !== undefined ? currentUser : (auth?.user ?? null);
  const canManageAccounts = isSuperAdmin(effectiveUser);

  const {
    data,
    loading,
    refreshing,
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
  } = useRoles();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] animate-fade-in">
        <div className="w-10 h-10 border-3 border-brand border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium text-ink-muted">Loading access control matrix…</p>
      </div>
    );
  }

  const roles = data?.roles || [];
  const admins = data?.admins || [];

  return (
    <div className="space-y-8 text-left">
      {/* 1. TOP ASYMMETRICAL OVERVIEW */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-edge">
            <KineticHeading
              kicker="ACCESS CONTROL"
              subtitle="Multi-tier privilege enforcement for departmental administrators, coordinators, and review officers"
            >
              Roles &amp; Permissions Matrix
            </KineticHeading>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <MorphActionButton
                status={refreshing ? 'loading' : 'idle'}
                idleLabel="Refresh"
                loadingLabel="Refreshing"
                variant="secondary"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => loadRoles(true)}
              />
              {canManageAccounts && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateAdminError(null);
                      setIsCreateAccountModalOpen(true);
                    }}
                    className="btn btn-primary min-h-[44px] px-4 inline-flex items-center gap-1.5 cursor-pointer shadow-xs font-ui"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Create Account</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="btn btn-secondary min-h-[44px] px-4 inline-flex items-center gap-1.5 cursor-pointer shadow-xs font-ui"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Create Role</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
            <BentoCard className="p-3.5">
              <span className="text-xs text-ink-muted block font-semibold mb-1">Defined Roles</span>
              <CountUpNumber value={roles.length} className="text-2xl font-bold text-ink" />
            </BentoCard>
            <BentoCard className="p-3.5">
              <span className="text-xs text-ink-muted block font-semibold mb-1">Admin Accounts</span>
              <CountUpNumber value={admins.length} className="text-2xl font-bold text-brand" />
            </BentoCard>
            <BentoCard className="p-3.5">
              <span className="text-xs text-ink-muted block font-semibold mb-1">Security Tier</span>
              <span className="text-2xl font-bold text-status-approved font-mono">RBAC L3</span>
            </BentoCard>
            <BentoCard className="p-3.5">
              <span className="text-xs text-ink-muted block font-semibold mb-1">Token Guard</span>
              <span className="text-2xl font-bold text-ink font-mono">HttpOnly</span>
            </BentoCard>
          </div>
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <Lock size={13} />
                  RBAC Boundary
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text">
                  Enforced
                </span>
              </div>
              <h2 className="text-base font-bold text-ink">Strict Privilege Isolation</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Capabilities are verified on every protected API endpoint (SEC-1). UI elements dynamically adapt while backend middleware confirms exact role membership.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Primary Role</span>
                  <span className="font-bold text-ink text-sm">SUPER_ADMIN</span>
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Session Vault</span>
                  <span className="font-bold text-status-approved text-sm">JWT Cookie</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
              <Key size={14} className="text-brand shrink-0" />
              <span>Immutable super-admin protection active</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {success && (
        <div role="status" className="p-4 rounded-xl bg-status-approved/10 border border-status-approved/20 flex items-center justify-between text-xs text-ink">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-status-approved shrink-0" />
            <span className="font-medium">{success}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="min-h-[44px] px-2 font-bold underline text-status-approved cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-status-rejected/10 border border-status-rejected/20 flex items-center justify-between text-xs text-ink">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-status-rejected shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="min-h-[44px] px-2 font-bold underline text-status-rejected cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. ROLES TIERS CARDS */}
      <RolesCardsGrid roles={roles} />

      {/* 3. PERMISSION CAPABILITY MATRIX TABLE */}
      <PermissionsMatrixTable />

      {/* 4. ADMINISTRATOR ACCOUNTS & ROLE ASSIGNMENT TABLE */}
      {!canManageAccounts && (
        <div
          role="note"
          className="p-3.5 rounded-xl bg-surface-sunken border border-edge flex items-center gap-2 text-xs text-ink-secondary"
        >
          <Lock className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          <span>
            Signed in as <strong className="text-ink">{effectiveUser?.role || 'ADMIN'}</strong>. Only{' '}
            <strong className="text-ink">SUPER_ADMIN</strong> accounts can create new sub-admin emails or change roles.
          </span>
        </div>
      )}
      <AdminAccountsTable
        admins={admins}
        roles={roles}
        assigningAdminId={assigningAdminId}
        onAssign={handleAssign}
        onUpdateEmail={handleUpdateAdminEmail}
        onDelete={handleDeleteAdmin}
        canManageRoles={canManageAccounts}
        currentAdminId={effectiveUser?.id ?? effectiveUser?.userId ?? null}
      />

      {/* 5. CREATE ROLE MODAL */}
      <CreateRoleModal
        isOpen={isModalOpen}
        creating={creating}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleCreateRole}
      />

      {/* 6. CREATE ADMIN ACCOUNT MODAL (SUPER_ADMIN ONLY) */}
      {canManageAccounts && (
        <CreateAdminAccountModal
          isOpen={isCreateAccountModalOpen}
          creating={creatingAdmin}
          serverError={createAdminError}
          onClose={() => {
            setCreateAdminError(null);
            setIsCreateAccountModalOpen(false);
          }}
          onCreate={handleCreateAdmin}
        />
      )}
    </div>
  );
};

export default RolesPermissionsPage;
