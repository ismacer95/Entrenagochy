import React from 'react';
import { FoodId } from '../game/types';

interface FoodIconProps {
  foodId: FoodId;
  size?: number;
  className?: string;
}

export const FoodIcon: React.FC<FoodIconProps> = ({
  foodId,
  size = 28,
  className = '',
}) => {
  switch (foodId) {
    case 'manzana':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M18 10C18 7 20 4.5 22.5 4"
            stroke="#6B4423"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M19 8.5C22.5 6 26.5 6.5 27 9.5C24 11.5 20.5 11 19 8.5Z"
            fill="#3B9E52"
            stroke="#1F5E30"
            strokeWidth="1.5"
          />
          <path
            d="M18 11.5C13.5 9.5 7.5 12.5 7.5 19.5C7.5 26 12 31.5 16 31.5C17.2 31.5 17.8 30.8 18 30.8C18.2 30.8 18.8 31.5 20 31.5C24 31.5 28.5 26 28.5 19.5C28.5 12.5 22.5 9.5 18 11.5Z"
            fill="#DC3B3B"
            stroke="#8E1C1C"
            strokeWidth="2"
          />
          <ellipse cx="13" cy="17.5" rx="2" ry="3.5" fill="#FF9696" opacity="0.65" />
        </svg>
      );

    case 'aguacate':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M7 14C7 9.5 11.5 7 18 7C24.5 7 29 9.5 29 14L27.5 28C27.2 29.8 25.8 31 24 31H12C10.2 31 8.8 29.8 8.5 28L7 14Z"
            fill="#D4A359"
            stroke="#875D25"
            strokeWidth="2"
          />
          <path
            d="M10.5 15.5C10.5 12.2 13.8 10.5 18 10.5C22.2 10.5 25.5 12.2 25.5 15.5L24.5 26.5H11.5L10.5 15.5Z"
            fill="#7BB642"
            stroke="#3E6E1E"
            strokeWidth="1.6"
          />
          <circle cx="18" cy="20.5" r="4" fill="#7D4F2A" stroke="#4D2E14" strokeWidth="1.5" />
          <circle cx="16.8" cy="19.3" r="1.2" fill="#B57E4E" />
        </svg>
      );

    case 'cocacola':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Classic red soda can */}
          <rect
            x="10"
            y="6.5"
            width="16"
            height="24.5"
            rx="3.5"
            fill="#D91E2A"
            stroke="#7F1017"
            strokeWidth="2"
          />
          {/* Silver top & bottom rims */}
          <rect
            x="11"
            y="5"
            width="14"
            height="3"
            rx="1.2"
            fill="#E2E8F0"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect x="11.5" y="29" width="13" height="2" rx="1" fill="#CBD5E1" />
          {/* Iconic white dynamic wave ribbon */}
          <path
            d="M11 19.5C14.5 16 21.5 22 25 17.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M11.5 22.8C15 20.5 21 24.5 24.5 21.5"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* Condensation fizz highlights */}
          <circle cx="14" cy="12" r="1.2" fill="#FCA5A5" />
          <circle cx="22.5" cy="13" r="1" fill="#FFFFFF" opacity="0.8" />
        </svg>
      );

    case 'pollo':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M5 19H31C30.5 26 25.5 30.5 18 30.5C10.5 30.5 5.5 26 5 19Z"
            fill="#FFFDF9"
            stroke="#3B4252"
            strokeWidth="2"
          />
          <path
            d="M8.5 19C9.5 13 14.5 11.5 18.5 12C22.5 12.5 26.5 14 27.5 19H8.5Z"
            fill="#F7EBD3"
            stroke="#B69B6D"
            strokeWidth="1.5"
          />
          <ellipse
            cx="15.5"
            cy="15.5"
            rx="6"
            ry="4.2"
            transform="rotate(-14 15.5 15.5)"
            fill="#D97B29"
            stroke="#8C4810"
            strokeWidth="1.8"
          />
          <circle cx="24" cy="16" r="2.6" fill="#46A058" stroke="#256332" strokeWidth="1.4" />
          <path d="M12 24.5H24" stroke="#E85D3F" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'hamburguesa':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Top brioche bun */}
          <path
            d="M6.5 16.5C6.5 10.5 11.5 7 18 7C24.5 7 29.5 10.5 29.5 16.5H6.5Z"
            fill="#E09132"
            stroke="#7C4310"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Sesame seeds */}
          <ellipse cx="14" cy="11.2" rx="1.3" ry="0.8" fill="#FEF3C7" />
          <ellipse cx="18.5" cy="9.8" rx="1.3" ry="0.8" fill="#FEF3C7" />
          <ellipse cx="22.8" cy="11.8" rx="1.3" ry="0.8" fill="#FEF3C7" />
          {/* Crisp green lettuce wave */}
          <path
            d="M5.5 18.2C8 16.4 10.5 19.6 13 18.2C15.5 16.8 18 19.6 20.5 18.2C23 16.8 25.5 19.6 28 18.2C29.2 17.5 30.2 18 30.5 18.8"
            stroke="#3B9E52"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Juicy patty + melted cheddar triangle */}
          <rect
            x="6.5"
            y="19.8"
            width="23"
            height="5.2"
            rx="2.4"
            fill="#6B3419"
            stroke="#3F1C0B"
            strokeWidth="1.8"
          />
          <path
            d="M11 19.6H25L21 24.4L16.5 21.8L13 24L11 19.6Z"
            fill="#FACC15"
          />
          {/* Bottom bun */}
          <path
            d="M7.5 25.4H28.5V27.6C28.5 29.4 26.9 30.6 25 30.6H11C9.1 30.6 7.5 29.4 7.5 27.6V25.4Z"
            fill="#D9822B"
            stroke="#7C4310"
            strokeWidth="2"
          />
        </svg>
      );
  }
};
