import React, { useState } from 'react';
import { Terminal, Shield, ArrowRight } from 'lucide-react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

interface CodeChefConnectCardProps {
  onConnect: (handle: string) => void;
  connecting: boolean;
  error: string | null;
}

export const CodeChefConnectCard: React.FC<CodeChefConnectCardProps> = ({ onConnect, connecting, error }) => {
  const [handle, setHandle] = useState('');
  const [validationErr, setValidationErr] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = handle.trim();
    if (!clean) {
      setValidationErr('Please enter your CodeChef handle or profile link');
      return;
    }

    // Extract handle if user pasted a CodeChef URL
    const parsedHandle = clean
      .replace(/^https?:\/\//i, '')
      .replace(/[?#].*$/, '')
      .replace(/\/+$/, '')
      .replace(/^@+/, '')
      .replace(/^(?:www\.)?codechef\.com\/?/i, '')
      .replace(/^\/?users\/?/i, '');

    const segments = parsedHandle.split('/').filter(Boolean);
    const candidate = (segments[0] || '').trim();

    if (!/^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(candidate)) {
      setValidationErr('Enter a valid CodeChef username (letters, numbers, dot, underscore, or hyphen)');
      return;
    }
    setValidationErr(null);
    onConnect(candidate);
  };

  return (
    <Card className="p-8 max-w-xl mx-auto border border-border bg-surface text-foreground shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Terminal className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Connect CodeChef Profile</h1>
          <p className="text-sm text-foreground-muted">Track your competitive programming progress and contest ratings</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Input
            label="CodeChef Username or Profile URL"
            value={handle}
            onChange={(e) => {
              setHandle(e.target.value);
              setValidationErr(null);
            }}
            placeholder="username or https://www.codechef.com/users/username"
            disabled={connecting}
            className="w-full"
          />
          {(validationErr || error) && (
            <p className="text-xs text-danger mt-1.5">{validationErr || error}</p>
          )}
        </div>

        <div className="p-3 bg-surface-sunken border border-border rounded-lg text-xs text-foreground-muted space-y-1.5">
          <div className="flex items-start gap-2">
            <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span>
              <strong>Auto-Sync with Profile:</strong> Connecting your handle here will automatically link it to your student profile links as well.
            </span>
          </div>
          <p className="text-xs text-foreground-muted/80 pl-6">
            Your handle will be linked immediately and data will sync automatically.
          </p>
        </div>

        <Button type="submit" variant="primary" disabled={connecting} className="w-full">
          {connecting ? 'Connecting…' : 'Connect CodeChef'}
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </form>
    </Card>
  );
};
