import React from 'react';
import { Phone } from 'lucide-react';
import { WebsiteSettings } from '../types';

export const FloatingCallButton: React.FC<{ settings?: WebsiteSettings | null }> = ({ settings }) => {
  const companyName = settings?.companyName || 'Vizag Jagan Travels';
  const phone = settings?.supportPhone || '+91 891 274 8800';
  const cleanTel = phone.replace(/[^+\d]/g, '');
  const telHref = cleanTel.length >= 6 ? `tel:${cleanTel}` : 'tel:+918912748800';

  return (
    <a
      href={telHref}
      aria-label={`Call ${companyName}`}
      title="Call Us"
      className="pointer-events-auto h-12 w-12 rounded-full bg-[#2563EB] hover:bg-[#1d4ed8] active:scale-95 text-white shadow-lg ring-2 ring-white/90 flex items-center justify-center shrink-0 transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
    >
      <Phone className="w-5 h-5 shrink-0" aria-hidden="true" />
    </a>
  );
};
