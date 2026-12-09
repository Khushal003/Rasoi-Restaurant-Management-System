export function ChefHatMark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M14 27c-4.2-.9-7-4.3-7-8.2 0-4.6 3.7-8.3 8.2-8.3.6 0 1.2.1 1.8.2C18.1 7.7 21.2 6 24.7 6c4.2 0 7.9 2.4 9.5 6 .4-.1.9-.1 1.3-.1 4.2 0 7.5 3.3 7.5 7.4 0 3.9-3 7.1-6.9 7.5" stroke="#f26a21" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 27v10a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V27M14 33h20" stroke="#f26a21" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ size = 'md' }) {
  return (
    <span className={`logo logo-${size}`}>
      <ChefHatMark size={size === 'lg' ? 56 : 26} />
      <span className="logo-text">Rasoi</span>
    </span>
  );
}
