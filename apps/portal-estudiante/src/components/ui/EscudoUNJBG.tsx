import React from 'react';

interface EscudoUNJBGProps {
  className?: string;
}

export const EscudoUNJBG: React.FC<EscudoUNJBGProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 72"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Escudo Institucional UNJBG"
  >
    <path
      d="M8 6C8 4.89543 8.89543 4 10 4H54C55.1046 4 56 4.89543 56 6V35C56 51.5 41.5 63.2 32 68C22.5 63.2 8 51.5 8 35V6Z"
      fill="#0A2540"
      stroke="#D4AF37"
      strokeWidth="3.2"
    />
    <path
      d="M14 11H50V34.5C50 46.8 39 56.2 32 60.4C25 56.2 14 46.8 14 34.5V11Z"
      fill="#123963"
      stroke="#D4AF37"
      strokeOpacity="0.45"
      strokeWidth="1.2"
    />
    <path
      d="M21 25C25.5 23.2 29 23.8 32 26C35 23.8 38.5 23.2 43 25V41C38.5 39.2 35 39.8 32 42C29 39.8 25.5 39.2 21 41V25Z"
      fill="#FFFFFF"
      fillOpacity="0.95"
    />
    <path d="M32 26V42" stroke="#0A2540" strokeWidth="1.6" />
    <circle cx="32" cy="17.5" r="3" fill="#D4AF37" />
    <text
      x="32"
      y="52.5"
      textAnchor="middle"
      fill="#D4AF37"
      fontSize="8.5"
      fontWeight="800"
      fontFamily="Inter, system-ui, sans-serif"
      letterSpacing="0.8"
    >
      UNJBG
    </text>
  </svg>
);
