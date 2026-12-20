import React from 'react';
import { Check, Minus } from 'lucide-react';
import type { AdminTab } from '@/shared/layout/Sidebar';
import { ALL_ADMIN_ROLES, ROLE_ALLOWED_TABS } from '@/shared/lib/roles';

const MATRIX_ROWS: Array<{ name: string; tab: AdminTab }> = [
  { name: 'Dashboard Overview', tab: 'dashboard' },
  { name: 'Moderation Queue & Submissions', tab: 'moderation' },
  { name: 'Student Directory & Profiles', tab: 'students' },
  { name: 'GitHub & CodeChef Insights', tab: 'github' },
  { name: 'Courses, Quizzes & Resources', tab: 'learning' },
  { name: 'Events, Registrations & Teams', tab: 'events' },
  { name: 'Campus Voting & Results', tab: 'voting' },
  { name: 'Announcements', tab: 'communications' },
  { name: 'Email Automations & History', tab: 'email-automation' },
  { name: 'Analytics & Exports', tab: 'exports' },
  { name: 'Resume Jobs', tab: 'resume-jobs' },
  { name: 'Storage & Drive Infrastructure', tab: 'storage' },
  { name: 'Roles & Permissions', tab: 'roles' },
  { name: 'Audit Security Logs', tab: 'audit-logs' },
  { name: 'Institutional Portal Settings', tab: 'settings' },
];

export const PermissionsMatrixTable: React.FC = () => {
  return (
    <div className="surface border border-edge rounded-xl shadow-xs overflow-hidden">
      <div className="p-5 border-b border-edge">
        <h3 className="text-base font-bold text-ink font-sans">
          Module Authorization Matrix
        </h3>
        <p className="text-xs text-ink-muted mt-0.5">
          Operational boundary and privilege tiers derived from the active RBAC policy
        </p>
      </div>

      <div className="table-responsive">
        <table className="w-full text-left text-sm border-collapse">
          <thead className="bg-surface-sunken text-ink-secondary text-xs font-semibold border-b border-edge">
            <tr>
              <th className="px-5 py-3">Feature Domain</th>
              {ALL_ADMIN_ROLES.map((role) => (
                <th key={role} className="px-4 py-3 text-center whitespace-nowrap">
                  {role}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {MATRIX_ROWS.map((row) => (
              <tr key={row.name} className="hover:bg-brand-soft/40 transition-colors">
                <td className="px-5 py-3.5 font-medium text-ink text-sm">
                  {row.name}
                </td>
                {ALL_ADMIN_ROLES.map((role) => {
                  const allowed = ROLE_ALLOWED_TABS[role].has(row.tab);
                  return (
                    <td key={role} className="px-4 py-3.5 text-center">
                      {allowed ? (
                        <span
                          aria-label={`${role} allowed`}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-status-approved/15 text-status-approved border border-status-approved/20"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          aria-label={`${role} restricted`}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-surface-sunken text-ink-muted"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PermissionsMatrixTable;
