import React from 'react';
import { Download, FileSpreadsheet, CheckCircle2, LucideIcon } from 'lucide-react';
import { BentoCard, MorphAccordion, MorphActionButton } from '@/shared/motion';

export interface DatasetItem {
  id: string;
  title: string;
  category: string;
  icon: LucideIcon;
  color: string;
  description: string;
  fields: string[];
  getUrl: () => string;
  filename: string;
}

export interface ExportCardProps {
  dataset: DatasetItem;
  isDownloading: boolean;
  onDownload: (id: string, url: string, filename: string) => void;
}

export const ExportCard: React.FC<ExportCardProps> = ({
  dataset,
  isDownloading,
  onDownload,
}) => {
  const Icon = dataset.icon;

  return (
    <BentoCard className="p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                dataset.color === 'blue'
                  ? 'bg-status-bg-approved text-status-approved'
                  : dataset.color === 'emerald'
                  ? 'bg-status-bg-approved text-status-approved'
                  : dataset.color === 'purple'
                  ? 'bg-status-bg-review text-status-review'
                  : 'bg-status-bg-rejected text-status-rejected'
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-semibold text-ink-muted">{dataset.category}</span>
              <h3 className="text-base font-display font-bold text-ink leading-snug">{dataset.title}</h3>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2 py-0.5 bg-surface-sunken text-ink-secondary rounded">
            <FileSpreadsheet className="w-3 h-3 text-status-approved" />
            .XLSX
          </span>
        </div>

        <p className="text-xs text-ink-secondary mb-4 leading-relaxed">{dataset.description}</p>

        {/* Schema preview accordion */}
        <div className="mb-5">
          <MorphAccordion
            title="Included Schema Attributes"
            subtitle={`Output file: ${dataset.filename}`}
            badge={<span className="badge badge-draft font-mono text-[10px]">{dataset.fields.length} cols</span>}
            defaultOpen
          >
            <div className="flex flex-wrap gap-1.5">
              {dataset.fields.map((field) => (
                <span
                  key={field}
                  className="text-xs font-medium px-2 py-0.5 bg-surface-sunken text-ink-secondary rounded border border-edge/60"
                >
                  {field}
                </span>
              ))}
            </div>
          </MorphAccordion>
        </div>
      </div>

      {/* Action Button */}
      <div className="pt-4 border-t border-edge flex items-center justify-between gap-3">
        <span className="text-xs text-ink-muted flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-status-approved" />
          {isDownloading ? 'Streaming workbook…' : 'Ready to stream'}
        </span>
        <MorphActionButton
          status={isDownloading ? 'loading' : 'idle'}
          idleLabel="Download"
          loadingLabel="Generating…"
          icon={<Download className="w-3.5 h-3.5" />}
          onClick={() => onDownload(dataset.id, dataset.getUrl(), dataset.filename)}
          className="bg-surface-inverse text-ink-inverse hover:opacity-90"
        />
      </div>
    </BentoCard>
  );
};
