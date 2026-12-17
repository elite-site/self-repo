import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, UserPlus } from 'lucide-react';
import { Dialog } from '@/shared/ui/Dialog';
import { KineticHeading, MorphActionButton, type MorphActionStatus } from '@/shared/motion';
import { CreateAdminAccountPayload } from '../types';

export interface CreateAdminAccountModalProps {
  isOpen: boolean;
  creating: boolean;
  serverError?: string | null;
  onClose: () => void;
  onCreate: (payload: CreateAdminAccountPayload) => Promise<boolean> | boolean;
}

interface FormErrors {
  username?: string;
  email?: string;
  password?: string;
  role?: string;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLE_OPTIONS: Array<{
  value: CreateAdminAccountPayload['role'];
  label: string;
}> = [
  {
    value: 'TEACHER',
    label: 'TEACHER — Teacher Reviewer (Moderation & Submissions only)',
  },
  { value: 'MODERATOR', label: 'MODERATOR — Content Moderator' },
  { value: 'EVENT_MANAGER', label: 'EVENT_MANAGER — Event Manager' },
  { value: 'ADMIN', label: 'ADMIN — Portal Administrator' },
];

export const CreateAdminAccountModal: React.FC<CreateAdminAccountModalProps> = ({
  isOpen,
  creating,
  serverError = null,
  onClose,
  onCreate,
}) => {
  const usernameInputRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<CreateAdminAccountPayload['role']>('TEACHER');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitStatus, setSubmitStatus] = useState<MorphActionStatus>('idle');

  useEffect(() => {
    if (isOpen) {
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('TEACHER');
      setShowPassword(false);
      setErrors({});
      setSubmitStatus('idle');
    }
  }, [isOpen]);

  useEffect(() => {
    if (creating) {
      setSubmitStatus('loading');
    }
  }, [creating]);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const trimmedUser = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUser) {
      next.username = 'Username is required.';
    } else if (trimmedUser.length < 3) {
      next.username = 'Username must be at least 3 characters.';
    } else if (!USERNAME_PATTERN.test(trimmedUser)) {
      next.username = 'Use letters, numbers, dots, underscores, or hyphens only.';
    }

    if (!trimmedEmail) {
      next.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      next.email = 'Enter a valid email address.';
    }

    if (!password) {
      next.password = 'Password is required.';
    } else if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }

    if (!role) {
      next.role = 'Select an access role.';
    }

    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitStatus('error');
      return;
    }

    setErrors({});
    setSubmitStatus('loading');
    const ok = await onCreate({
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
    });
    setSubmitStatus(ok ? 'success' : 'error');
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Create Admin Account"
      description="Provision a role-scoped administrator or teacher reviewer account."
      size="md"
      initialFocusRef={usernameInputRef}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4 text-left">
        <KineticHeading
          as="h3"
          kicker="SUPER ADMIN · ACCOUNT PROVISIONING"
          headingClassName="text-lg sm:text-xl font-ui font-semibold"
        >
          Account Credentials &amp; Scope
        </KineticHeading>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-status-rejected/30 bg-status-bg-rejected px-3.5 py-2.5 text-xs text-status-rejected"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="font-body leading-relaxed">{serverError}</span>
          </div>
        )}

        <div>
          <label htmlFor="create-admin-username" className="label font-ui">
            Username
          </label>
          <input
            ref={usernameInputRef}
            id="create-admin-username"
            name="username"
            type="text"
            required
            autoComplete="off"
            placeholder="e.g. dr.sharma"
            value={username}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? 'create-admin-username-error' : undefined}
            onChange={(e) => {
              setUsername(e.target.value);
              if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
              if (submitStatus === 'error') setSubmitStatus('idle');
            }}
            className="input min-h-[44px] font-mono"
          />
          {errors.username && (
            <p id="create-admin-username-error" role="alert" className="error-text font-body">
              {errors.username}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="create-admin-email" className="label font-ui">
            Email
          </label>
          <input
            id="create-admin-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            placeholder="faculty@sasi.ac.in"
            value={email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'create-admin-email-error' : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              if (submitStatus === 'error') setSubmitStatus('idle');
            }}
            className="input min-h-[44px] font-body"
          />
          {errors.email && (
            <p id="create-admin-email-error" role="alert" className="error-text font-body">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="create-admin-password" className="label font-ui">
            Password
          </label>
          <div className="relative flex items-center">
            <input
              id="create-admin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              value={password}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'create-admin-password-error' : undefined}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                if (submitStatus === 'error') setSubmitStatus('idle');
              }}
              className="input min-h-[44px] pr-12 font-body"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p id="create-admin-password-error" role="alert" className="error-text font-body">
              {errors.password}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="create-admin-role" className="label font-ui">
            Role
          </label>
          <select
            id="create-admin-role"
            name="role"
            value={role}
            aria-invalid={Boolean(errors.role)}
            aria-describedby={errors.role ? 'create-admin-role-error' : undefined}
            onChange={(e) => {
              setRole(e.target.value as CreateAdminAccountPayload['role']);
              if (errors.role) setErrors((prev) => ({ ...prev, role: undefined }));
              if (submitStatus === 'error') setSubmitStatus('idle');
            }}
            className="select min-h-[44px] font-ui cursor-pointer"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.role && (
            <p id="create-admin-role-error" role="alert" className="error-text font-body">
              {errors.role}
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-edge flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary min-h-[44px] px-4 font-ui cursor-pointer"
          >
            Cancel
          </button>
          <MorphActionButton
            type="submit"
            status={creating ? 'loading' : submitStatus}
            idleLabel="Create Account"
            loadingLabel="Provisioning"
            successLabel="Created"
            errorLabel="Retry"
            icon={<UserPlus className="w-4 h-4" />}
          />
        </div>
      </form>
    </Dialog>
  );
};

export default CreateAdminAccountModal;
