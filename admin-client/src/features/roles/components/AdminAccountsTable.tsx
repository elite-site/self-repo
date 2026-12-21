import React, { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { AdminAccountItem, RoleItem } from '../types';
import { useOptionalAuth } from '@/context/AuthContext';
import { isSuperAdmin } from '@/shared/lib/roles';

interface AdminAccountsTableProps {
  admins: AdminAccountItem[];
  roles: RoleItem[];
  assigningAdminId: string | null;
  onAssign: (adminId: string, roleId: string) => void;
  onUpdateEmail?: (adminId: string, email: string) => Promise<boolean> | boolean;
  onDelete?: (adminId: string, label: string) => void;
  canManageRoles?: boolean;
  currentAdminId?: string | null;
}

function getRoleBadgeStyle(role: string): { label: string; className: string } {
  switch (role) {
    case 'TEACHER':
      return {
        label: 'Teacher reviewer',
        className: 'bg-brand-soft text-brand-soft-text border-brand/25',
      };
    case 'SUPER_ADMIN':
      return {
        label: 'SUPER_ADMIN',
        className: 'bg-status-bg-approved text-status-approved border-status-approved/25',
      };
    case 'ADMIN':
      return {
        label: 'ADMIN',
        className: 'bg-status-bg-review text-status-review border-status-review/25',
      };
    case 'EVENT_MANAGER':
      return {
        label: 'EVENT_MANAGER',
        className: 'bg-status-bg-pending text-status-pending border-status-pending/25',
      };
    case 'MODERATOR':
    default:
      return {
        label: role,
        className: 'bg-surface-sunken text-ink border-edge',
      };
  }
}

export const AdminAccountsTable: React.FC<AdminAccountsTableProps> = ({
  admins,
  roles,
  assigningAdminId,
  onAssign,
  onUpdateEmail,
  onDelete,
  canManageRoles,
  currentAdminId,
}) => {
  const auth = useOptionalAuth();
  const allowMutation =
    canManageRoles !== undefined ? canManageRoles : isSuperAdmin(auth?.user);
  const selfId = currentAdminId ?? auth?.user?.id ?? auth?.user?.userId ?? null;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftEmail, setDraftEmail] = useState('');

  const startEdit = (adm: AdminAccountItem) => {
    setEditingId(adm.id);
    setDraftEmail(adm.email || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftEmail('');
  };

  const saveEdit = async (adminId: string) => {
    if (!onUpdateEmail) return;
    const ok = await onUpdateEmail(adminId, draftEmail);
    if (ok) {
      cancelEdit();
    }
  };

  return (
    <div className="surface border border-edge rounded-xl shadow-xs overflow-hidden">
      <div className="p-5 border-b border-edge flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-ink font-ui">
            Administrator Accounts &amp; Role Assignment
          </h3>
          <p className="text-xs text-ink-muted mt-0.5 font-body">
            Assigned Google emails and role tiers with administrative access to this portal instance
          </p>
        </div>
        <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-brand-soft text-brand-soft-text border border-brand/20">
          {admins.length} Organizers
        </span>
      </div>

      <div className="table-responsive">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="bg-surface-sunken text-ink-secondary text-xs font-semibold border-b border-edge">
            <tr>
              <th className="px-5 py-3">Username</th>
              <th className="px-5 py-3">Email Address</th>
              <th className="px-5 py-3">System Access Role</th>
              <th className="px-5 py-3">Assigned Role</th>
              {allowMutation && (onUpdateEmail || onDelete) && (
                <th className="px-5 py-3 text-right">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {admins.map((adm) => {
              const isAssigning = assigningAdminId === adm.id;
              const matchingRole = roles.find((r) => r.name === adm.role);
              const badge = getRoleBadgeStyle(adm.role);
              const isSelf = Boolean(selfId && selfId === adm.id);
              const isEditing = editingId === adm.id;
              return (
                <tr key={adm.id} className="hover:bg-brand-soft/40 transition-colors">
                  <td className="px-5 py-3.5 font-bold text-ink text-sm">
                    {adm.username}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-ink-secondary">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="email"
                          aria-label={`Edit email for ${adm.username}`}
                          value={draftEmail}
                          onChange={(e) => setDraftEmail(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void saveEdit(adm.id);
                            if (e.key === 'Escape') cancelEdit();
                          }}
                          className="input text-xs min-h-[36px] px-2.5 py-1 max-w-[240px]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => void saveEdit(adm.id)}
                          disabled={isAssigning}
                          aria-label="Save email"
                          className="btn btn-primary min-h-[36px] min-w-[36px] px-2 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          aria-label="Cancel edit"
                          className="btn btn-ghost min-h-[36px] min-w-[36px] px-2 inline-flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      adm.email
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center font-mono text-xs font-bold px-2.5 py-1 rounded-full border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      aria-label={`Assign role for ${adm.username}`}
                      value={matchingRole ? matchingRole.id : ''}
                      disabled={isAssigning || !allowMutation}
                      title={!allowMutation ? 'Only SUPER_ADMIN can modify account roles' : undefined}
                      onChange={(e) => {
                        if (!allowMutation) return;
                        onAssign(adm.id, e.target.value);
                      }}
                      className="select text-xs min-h-[44px] px-3 py-1.5 cursor-pointer max-w-[200px]"
                    >
                      <option value="">Default ({adm.role})</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  {allowMutation && (onUpdateEmail || onDelete) && (
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {onUpdateEmail && !isEditing && (
                          <button
                            type="button"
                            onClick={() => startEdit(adm)}
                            disabled={isAssigning}
                            aria-label={`Edit email for ${adm.username}`}
                            title="Edit email"
                            className="btn btn-ghost min-h-[44px] sm:min-h-[36px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Email</span>
                          </button>
                        )}
                        {onDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(adm.id, adm.email || adm.username)}
                            disabled={isAssigning || isSelf}
                            title={isSelf ? 'You cannot delete your own account' : 'Remove admin account'}
                            aria-label={`Remove ${adm.username}`}
                            className="btn btn-ghost min-h-[44px] sm:min-h-[36px] px-2.5 text-xs text-status-rejected inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminAccountsTable;
