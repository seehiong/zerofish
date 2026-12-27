import React from 'react';
import { Language } from '../game/types';

type KeyTone = 'tile' | 'brass' | 'quiet';

interface ReefKeyProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: KeyTone;
}

/** A button made like the board's tiles: a raised key that sinks when pressed. */
export const ReefKey: React.FC<ReefKeyProps> = ({ tone = 'tile', className = '', children, ...rest }) => (
  <button
    type="button"
    {...rest}
    className={`reef-key reef-key-${tone} inline-flex items-center justify-center gap-2 px-4 min-h-13 font-display font-bold text-lg leading-tight ${className}`}
  >
    {children}
  </button>
);

/** A dialog on a stone slab in a brass frame, over a dimmed scene. */
export const ReefDialog: React.FC<{ danger?: boolean; children: React.ReactNode }> = ({ danger, children }) => (
  <div
    className="fixed inset-0 z-20 flex items-center justify-center p-4"
    style={{ backgroundColor: danger ? 'rgba(22, 6, 14, 0.72)' : 'rgba(4, 13, 20, 0.68)' }}
  >
    <div className="reef-slab reef-scroll w-full max-w-md max-h-[92dvh] overflow-y-auto p-5 text-center space-y-4">
      {children}
    </div>
  </div>
);

export interface Choice<T extends string> {
  value: T;
  label: string;
}

/** Two or more options in one carved slot, with the chosen one raised. */
export function ReefSwitch<T extends string>({ label, value, choices, onChange }: {
  label: string;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="reef-slot inline-flex p-1">
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => onChange(choice.value)}
          className={`min-h-10 px-3.5 rounded-md font-display font-bold text-base whitespace-nowrap cursor-pointer ${
            choice.value === value ? 'reef-chosen' : 'text-slate-200 hover:text-white'
          }`}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}

const LANGUAGES: Choice<Language>[] = [
  { value: 'en', label: 'EN' },
  { value: 'zh', label: '中文' },
];

export const LanguageSwitch: React.FC<{ language: Language; onChange: (lang: Language) => void }> = ({
  language,
  onChange,
}) => <ReefSwitch label="Language" value={language} choices={LANGUAGES} onChange={onChange} />;
