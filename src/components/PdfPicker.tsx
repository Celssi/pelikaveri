'use client';

import { FilePlus2 } from 'lucide-react';

export function PdfPicker({
  id,
  label,
  disabled,
  multiple,
  onFiles,
}: {
  id: string;
  label?: string;
  disabled?: boolean;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label
      htmlFor={id}
      className={disabled ? 'pdf-picker is-disabled' : 'pdf-picker'}
    >
      <FilePlus2 size={18} aria-hidden />
      {label ?? (multiple ? 'Valitse PDF-tiedostoja' : 'Valitse PDF')}
      <input
        id={id}
        className="file-input"
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        disabled={disabled}
        onChange={event => {
          const list = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (list.length > 0) onFiles(list);
        }}
      />
    </label>
  );
}
