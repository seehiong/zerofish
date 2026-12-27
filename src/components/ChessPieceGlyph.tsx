import React from 'react';
import { ChessPiece } from '../game/types';

interface ChessPieceGlyphProps {
  piece: ChessPiece;
  className?: string;
}

export const ChessPieceGlyph: React.FC<ChessPieceGlyphProps> = ({ piece, className = 'w-5 h-5' }) => {
  if (piece === 'rook') {
    // Castle / Rook silhouette
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M5 3h3v2.5h2.5V3h3v2.5H16V3h3v6l-2 2v7l2 2v1H5v-1l2-2v-7L5 9V3zm4 8v6.5h6V11H9z" />
      </svg>
    );
  }
  if (piece === 'bishop') {
    // Bishop silhouette
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <circle cx="12" cy="4.2" r="1.8" />
        <path d="M12 6.8c-2.6 1.5-4.3 4-4.3 6.7 0 1.8.8 3.2 2 4l-1.7 1.5H7v2h10v-2h-1l-1.7-1.5c1.2-.8 2-2.2 2-4 0-2.7-1.7-5.2-4.3-6.7zm.8 3.2-1.8 3.6 1.3.7 1.8-3.6-1.3-.7z" />
      </svg>
    );
  }
  // Horse / Knight silhouette
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.5 21H6.5v-2h1.2l1.1-3.2c-1.8-.3-2.6-1.7-2.6-3.1 0-1.9 1.2-3.4 2.7-4.5L7.6 6.8 9.2 5l1.4.8c.9-.5 2-.8 3.2-.8 2.8 0 4.9 1.9 4.9 4.8 0 1.8-.8 3.4-2.1 4.5l.4 4.7h.5v2zm-6.1-11.2c-.6 0-1 .4-1 1s.4 1 1 1 1-.4 1-1-.4-1-1-1z" />
    </svg>
  );
};
