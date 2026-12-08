import React from 'react';

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

/**
 * Reusable accessible form field pattern:
 * - Associates <label htmlFor={id}> explicitly with the control.
 * - Exposes deterministic hint/error IDs (`${id}-hint`, `${id}-error`) for aria-describedby.
 * - Announces validation messages with role="alert".
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[#1B1B24]">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-[#93000A]">
            *
          </span>
        )}
      </label>

      {hint && (
        <p id={`${id}-hint`} className="text-xs text-[#464555]">
          {hint}
        </p>
      )}

      {children}

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-[#93000A]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
