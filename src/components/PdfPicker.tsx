'use client';

export function PdfPicker({
  id,
  disabled,
  multiple,
  onFiles,
}: {
  id: string;
  disabled?: boolean;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label
      htmlFor={id}
      className={disabled ? 'pdf-picker is-disabled' : 'pdf-picker'}
    >
      {multiple ? 'Valitse PDF-tiedostoja' : 'Valitse PDF'}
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
