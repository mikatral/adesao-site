import type { ReactNode } from 'react';

type UploadAreaProps = {
  title: string;
  description: ReactNode;
  children: ReactNode;
};

export function UploadArea({ title, description, children }: UploadAreaProps) {
  return (
    <div className="adesao-filebox">
      <strong>{title}</strong>
      <p className="adesao-muted">{description}</p>
      {children}
    </div>
  );
}
