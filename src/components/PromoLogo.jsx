// ЛОГОТИП САЙТУ
function PromoLogo({ size = 34, withText = false }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', userSelect: 'none' }}>
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="promoLogoGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill="url(#promoLogoGrad)" />
        <path
          d="M10.5 17.8V11.5C10.5 10.9477 10.9477 10.5 11.5 10.5H17.8C18.0652 10.5 18.3196 10.6054 18.5071 10.7929L25.2929 17.5787C25.8787 18.1645 25.8787 19.1142 25.2929 19.7L19.7 25.2929C19.1142 25.8787 18.1645 25.8787 17.5787 25.2929L10.7929 18.5071C10.6054 18.3196 10.5 18.0652 10.5 17.8Z"
          fill="#ffffff"
        />
        <circle cx="14.5" cy="14.5" r="1.6" fill="#4f46e5" />
        <circle cx="26.5" cy="9.5" r="2.5" fill="#fbbf24" />
      </svg>
      {withText && (
        <span className="logo-text">
          Promo<span>HUB</span>
        </span>
      )}
    </div>
  );
}

export default PromoLogo;
