import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { WebsiteSettings } from '../types';

export const WhatsAppWidget: React.FC<{ settings?: WebsiteSettings | null }> = ({ settings }) => {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState('Vehicle Availability');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (settings && !settings.showWhatsAppWidget) {
    return null;
  }

  const companyName = settings?.companyName || 'Vizag Jagan Travels';
  const whatsappNumber = (settings?.whatsappNumber || '918912748800').replace(/[^\d]/g, '') || '918912748800';
  const greeting = settings?.whatsappDefaultMessage || `Hello ${companyName} Dispatch`;

  const prefilledText = encodeURIComponent(
    `${greeting}, I would like help with: ${topic}.\nName: ${name || 'Traveller'}\nPhone: ${phone || '-'}\nDetails: ${message || 'Please share available vehicles and rates.'}`
  );
  const waHref = `https://wa.me/${whatsappNumber}?text=${prefilledText}`;

  const handleLogEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name,
          phone,
          subject: `WhatsApp: ${topic}`,
          message: message || `Requested ${topic} via WhatsApp desk.`,
          source: 'WhatsApp',
        }),
      });
      setSubmitted(true);
    } catch {
      // Allow direct WhatsApp launch regardless
      setSubmitted(true);
    }
  };

  return (
    <div className="relative pointer-events-auto">
      {open && (
        <div className="absolute bottom-14 right-0 z-50 mb-1 w-80 sm:w-96 bg-white border border-[#E8DFCE] rounded-xl shadow-2xl overflow-hidden">
          <div className="bg-[#0B1F3A] border-b border-[#C88A14]/40 text-white px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#F3BA42]">WhatsApp Travel Desk</p>
              <p className="text-xs text-amber-100/80">Instant fleet quotes & dispatch help</p>
            </div>
            <button
              type="button"
              aria-label="Close WhatsApp enquiry box"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleLogEnquiry} className="p-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Enquiry Type</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:border-[#C88A14]"
              >
                <option value="Vehicle Availability">Ask Vehicle Availability</option>
                <option value="Custom Quotation">Request Custom Quotation</option>
                <option value="Booking Details">Receive Booking Details</option>
                <option value="Customer Support">24/7 Customer Support</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3 py-2 text-xs border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:border-[#C88A14]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="px-3 py-2 text-xs border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:border-[#C88A14]"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Pickup city, travel date, passenger count..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:border-[#C88A14]"
            />

            {submitted && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                Logged with dispatch! You can also launch WhatsApp directly below.
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 py-2 px-3 bg-[#FBF8F1] hover:bg-[#F4EAD2] border border-[#E8DFCE] text-[#0B1F3A] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Save Enquiry
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Open WhatsApp
              </a>
            </div>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open WhatsApp travel enquiry"
        title="WhatsApp"
        className="h-12 w-12 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-lg ring-2 ring-white/90 flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-6 h-6 fill-current shrink-0"
          aria-hidden="true"
        >
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.75 14.01c-.24.68-1.42 1.3-1.97 1.38-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.06.92 2.21.08.15.13.33.03.53-.1.2-.15.33-.3.51-.15.18-.32.4-.45.54-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.11 1.17 1.04 2.16 1.37 2.46 1.52.3.15.48.13.66-.08.18-.21.75-.88.95-1.18.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.08.13.08.73-.16 1.41Z" />
        </svg>
      </button>
    </div>
  );
};
