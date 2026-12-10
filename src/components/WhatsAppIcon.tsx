interface WhatsAppIconProps {
  size?: number;
  className?: string;
}

export function WhatsAppIcon({ size = 20, className }: WhatsAppIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 32 448 448" fill="currentColor"
      className={className} aria-hidden="true" focusable="false">
      <use href="/images/whatsapp.svg#whatsapp-mark" />
    </svg>
  );
}
