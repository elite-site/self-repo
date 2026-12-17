import React from 'react';
import { AdminAccountItem, RoleItem } from '../types';
import { useOptionalAuth } from '@/context/AuthContext';
import { isSuperAdmin } from '@/shared/lib/roles';

interface AdminAccountsTableProps {
  admins: AdminAccountItem[];
  roles: RoleItem[];
  assigningAdminId: string | null;
  onAssign: (adminId: string, roleId: string) => void;
  canManageRoles?: boolean;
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
  canManageRoles,
}) => {
  const auth = useOptionalAuth();
  const allowMutation =
    canManageRoles !== undefined ? canManageRoles : isSuperAdmin(auth?.user);

  return (
    <div className="surface border border-edge rounded-xl shadow-xs overflow-hidden">
      <div className="p-5 border-b border-edge flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-ink font-ui">
            Administrator Accounts &amp; Role Assignment
          </h3>
          <p className="text-xs text-ink-muted mt-0.5 font-body">
            Assigned credentials with administrative access to this portal instance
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
              <th className="px-5 py-3">Assigned Role Override</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {admins.map((adm) => {
              const isAssigning = assigningAdminId === adm.id;
              const matchingRole = roles.find((r) => r.name === adm.role);
              const badge = getRoleBadgeStyle(adm.role);
              return (
                <tr key={adm.id} className="hover:bg-brand-soft/40 transition-colors">
                  <td className="px-5 py-3.5 font-bold text-ink text-sm">
                    {adm.username}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-ink-secondary">
                    {adm.email}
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
