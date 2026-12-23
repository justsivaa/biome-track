import React from "react";

interface BrandLogoProps {
  size?: number;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0 }}
  >
    <rect
      x="1"
      y="1"
      width="30"
      height="30"
      rx="8"
      fill="url(#bt_bg)"
      stroke="rgba(255,255,255,0.14)"
      strokeWidth="1.2"
    />
    {/* Layered geometric biome leaf + track nodes */}
    <path
      d="M9.5 22.5C9.5 14.5 14.2 9.5 22.5 9.5C22.5 17.8 17.5 22.5 9.5 22.5Z"
      fill="url(#bt_leaf)"
    />
    <path
      d="M10.5 21.5L19.5 12.5"
      stroke="#09090B"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <circle cx="21.5" cy="21.5" r="2.2" fill="#34D399" />
    <defs>
      <linearGradient id="bt_bg" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
        <stop stopColor="#18181F" />
        <stop offset="1" stopColor="#0D0D11" />
      </linearGradient>
      <linearGradient id="bt_leaf" x1="9.5" y1="9.5" x2="22.5" y2="22.5" gradientUnits="userSpaceOnUse">
        <stop stopColor="#6EE7B7" />
        <stop offset="1" stopColor="#10B981" />
      </linearGradient>
    </defs>
  </svg>
);
