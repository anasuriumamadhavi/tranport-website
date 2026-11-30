import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CreditCard,
  Download,
  FileText,
  HelpCircle,
  Navigation,
  Search,
  Star,
  User,
  X,
} from 'lucide-react';
import { Booking, PaymentRecord, Review, UserProfile, WebsiteSettings } from '../types';
import { apiFetch, formatINR } from '../lib/api';
import { downloadBookingInvoicePdf } from '../lib/invoicePdf';
import { TrackMyBooking } from './TrackMyBooking';

interface CustomerDashboardProps {
  user: UserProfile | null;
  token: string | null;
  settings?: WebsiteSettings | null;
  onUpdateUser: (user: UserProfile) => void;
  onFeedbackSubmitted?: (review: Review) => void;
  onGoToLogin: () => void;
  onBookNewTrip: () => void;
}

type CustomerTab =
  | 'upcoming'
  | 'track'
  | 'history'
  | 'cancellations'
  | 'payments'
  | 'profile'
  | 'support';

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  user,
  token,
  settings,
  onUpdateUser,
  onFeedbackSubmitted,
  onGoToLogin,
  onBookNewTrip,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerTab>('upcoming');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<Booking | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackCity, setFeedbackCity] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [trackBookingCode, setTrackBookingCode] = useState<string>('');

  // Guest booking lookup
  const [lookupCode, setLookupCode] = useState('');
  const [lookupContact, setLookupContact] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Profile form
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileAddress, setProfileAddress] = useState(user?.address || '');

  // Security & Recovery PIN form
  const [newRecoveryPin, setNewRecoveryPin] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Support form
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBookingCode, setSupportBookingCode] = useState('');
  const [supportMessage, setSupportMessage] = useState('');

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfilePhone(user.phone);
      setProfileAddress(user.address || '');
    }
  }, [user]);

  const loadCustomerData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [bkgRes, payRes] = await Promise.all([
        apiFetch<{ bookings: Booking[] }>('/api/bookings/my', {}, token),
        apiFetch<{ payments: PaymentRecord[] }>('/api/payments/my', {}, token),
      ]);
      setBookings(bkgRes.bookings);
      setPayments(payRes.payments);
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      void loadCustomerData();
    }
  }, [token]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    try {
      const res = await apiFetch<{ booking: Booking }>(
        `/api/bookings/lookup?bookingCode=${encodeURIComponent(lookupCode)}&contact=${encodeURIComponent(lookupContact)}`
      );
      setBookings([res.booking]);
      setSelectedBooking(res.booking);
    } catch (err) {
      setLookupError((err as Error).message);
    }
  };

  const handleCancelRequest = async (booking: Booking) => {
    try {
      const res = await apiFetch<{ booking: Booking }>(
        `/api/bookings/${booking.id}/cancel-request`,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: cancelReason || 'Change of travel plan',
            email: booking.customerEmail,
          }),
        },
        token
      );
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? res.booking : b)));
      setCancelTargetId(null);
      setCancelReason('');
      setStatusMessage(`Cancellation request submitted for ${booking.bookingCode}.`);
    } catch (err) {
      setStatusMessage((err as Error).message);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackTarget) return;
    setFeedbackError(null);
    if (feedbackComment.trim().length < 3) {
      setFeedbackError('Please write a short comment about your trip.');
      return;
    }
    setFeedbackSubmitting(true);
    try {
      const res = await apiFetch<{ review: Review; booking?: Booking; message: string }>(
        `/api/bookings/${feedbackTarget.id}/feedback`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: feedbackRating,
            roleOrCity: feedbackCity.trim() || undefined,
            comment: feedbackComment.trim(),
            email: feedbackTarget.customerEmail,
          }),
        },
        token
      );
      if (res.booking) {
        setBookings((prev) => prev.map((b) => (b.id === feedbackTarget.id ? res.booking! : b)));
        if (selectedBooking?.id === feedbackTarget.id) {
          setSelectedBooking(res.booking);
        }
      }
      onFeedbackSubmitted?.(res.review);
      setStatusMessage(res.message);
      setFeedbackTarget(null);
      setFeedbackComment('');
      setFeedbackCity('');
      setFeedbackRating(5);
    } catch (err) {
      setFeedbackError((err as Error).message);
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await apiFetch<{ user: UserProfile }>(
        '/api/auth/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: profileName,
            phone: profilePhone,
            address: profileAddress,
          }),
        },
        token
      );
      onUpdateUser(res.user);
      setStatusMessage('Profile details updated.');
    } catch (err) {
      setStatusMessage((err as Error).message);
    }
  };

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!newRecoveryPin.trim() && !newPassword) {
      setStatusMessage('Enter a new Recovery PIN or a new password to update.');
      return;
    }
    if (newRecoveryPin.trim() && newRecoveryPin.trim().length < 4) {
      setStatusMessage('Recovery PIN must be at least 4 characters.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setStatusMessage('New password must be at least 6 characters.');
      return;
    }
    if (newPassword && newPassword !== confirmNewPassword) {
      setStatusMessage('New password and confirmation do not match.');
      return;
    }
    try {
      const res = await apiFetch<{ user: UserProfile }>(
        '/api/auth/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...(newRecoveryPin.trim() ? { recoveryPin: newRecoveryPin.trim() } : {}),
            ...(newPassword ? { currentPassword, newPassword } : {}),
          }),
        },
        token
      );
      onUpdateUser(res.user);
      setNewRecoveryPin('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setStatusMessage('Account security & recovery settings updated.');
    } catch (err) {
      setStatusMessage((err as Error).message);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: user?.name || 'Customer',
          email: user?.email || '',
          phone: user?.phone || lookupContact || 'N/A',
          subject: supportSubject || 'Trip Support Request',
          bookingCode: supportBookingCode || undefined,
          message: supportMessage,
          source: 'Support',
        }),
      });
      setSupportSubject('');
      setSupportBookingCode('');
      setSupportMessage('');
      setStatusMessage('Support ticket logged with our 24/7 dispatch desk.');
    } catch (err) {
      setStatusMessage((err as Error).message);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const upcomingBookings = bookings.filter(
    (b) =>
      b.journeyDate >= today &&
      !['Completed', 'Cancelled', 'Rejected'].includes(b.bookingStatus)
  );
  const historyBookings = bookings.filter(
    (b) =>
      b.journeyDate < today ||
      ['Completed', 'Cancelled', 'Rejected'].includes(b.bookingStatus)
  );
  const cancellationBookings = bookings.filter((b) =>
    ['Cancellation Requested', 'Cancelled'].includes(b.bookingStatus)
  );

  if (!user && bookings.length === 0) {
    return (
      <section className="py-10 sm:py-14 bg-[#FBF8F1] min-h-[80vh]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
          <TrackMyBooking token={token} settings={settings} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <div className="bg-white border border-[#E8DFCE] rounded-xl p-7 flex flex-col justify-between">
            <div>
              <h1 className="text-xl font-bold text-[#0B1F3A]">Customer Trip Dashboard</h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Sign in to access all your upcoming trips, past booking history, Razorpay payment receipts, profile settings, and PDF invoices.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onGoToLogin}
                className="px-5 py-2.5 bg-[#0B1F3A] hover:bg-[#143159] border border-[#C88A14]/40 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Sign In / Create Account
              </button>
              <button
                type="button"
                onClick={onBookNewTrip}
                className="px-5 py-2.5 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-sm font-bold rounded-lg cursor-pointer"
              >
                New Booking
              </button>
            </div>
          </div>

          <form
            onSubmit={handleLookup}
            className="bg-white border border-[#E8DFCE] rounded-xl p-7 space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-[#0B1F3A]">Track Guest Booking</h2>
              <p className="text-xs text-slate-500 mt-1">
                Try sample booking <span className="font-mono text-[#0B1F3A]">VF-2026-1042</span> with{' '}
                <span className="font-mono text-[#0B1F3A]">karthik.s@example.com</span>
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Booking Reference ID</label>
              <input
                type="text"
                required
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="e.g. VF-2026-1042"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:border-[#C88A14]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Registered Email or Mobile</label>
              <input
                type="text"
                required
                value={lookupContact}
                onChange={(e) => setLookupContact(e.target.value)}
                placeholder="karthik.s@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:border-[#C88A14]"
              />
            </div>
            {lookupError && <p className="text-xs text-red-700">{lookupError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-sm font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Find Booking & Invoice
            </button>
          </form>
          </div>
        </div>
      </section>
    );
  }

  const tabs: Array<{ id: CustomerTab; label: string; icon: React.ReactNode }> = [
    { id: 'upcoming', label: `Upcoming Trips (${upcomingBookings.length})`, icon: <Calendar className="w-4 h-4" /> },
    { id: 'track', label: 'Track My Booking', icon: <Navigation className="w-4 h-4" /> },
    { id: 'history', label: `Booking History (${historyBookings.length})`, icon: <FileText className="w-4 h-4" /> },
    { id: 'cancellations', label: 'Cancellations', icon: <X className="w-4 h-4" /> },
    { id: 'payments', label: 'Payment History', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
    { id: 'support', label: 'Contact Support', icon: <HelpCircle className="w-4 h-4" /> },
  ];

  const renderBookingRows = (list: Booking[]) => {
    if (loading) {
      return <p className="text-sm text-slate-500 py-8 text-center">Loading your trips...</p>;
    }
    if (list.length === 0) {
      return (
        <div className="py-10 text-center">
          <p className="text-sm text-slate-500">No bookings in this view yet.</p>
          <button
            type="button"
            onClick={onBookNewTrip}
            className="mt-3 px-4 py-2 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-xs font-bold rounded-lg cursor-pointer"
          >
            Book a Car or Bus
          </button>
        </div>
      );
    }
    return (
      <div className="divide-y divide-[#E8DFCE]/70">
        {list.map((b) => (
          <div key={b.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#9A6506] font-mono">
                {b.bookingCode}
                <span className="mx-2 text-slate-300 font-sans">·</span>
                <span className="font-sans text-[#0B1F3A] font-semibold">{b.bookingStatus}</span>
                <span className="mx-2 text-slate-300 font-sans">·</span>
                <span className="font-sans text-slate-600">{b.paymentStatus}</span>
              </p>
              <h3 className="text-base font-bold text-[#0B1F3A]">{b.vehicleName}</h3>
              <p className="text-xs text-slate-600">
                {b.pickupLocation} → {b.dropLocation}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {b.journeyDate} at {b.journeyTime} · {b.tripType} · {b.passengerCount} Passengers
                {b.driverName ? ` · Driver: ${b.driverName} (${b.driverPhone})` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="text-right mr-2">
                <p className="text-xs text-slate-500">Total / Paid</p>
                <p className="text-sm font-bold text-[#0B1F3A] tabular-nums">
                  {formatINR(b.totalFare)} / <span className="text-emerald-700">{formatINR(b.paidAmount)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTrackBookingCode(b.bookingCode);
                  setActiveTab('track');
                }}
                className="px-3 py-2 text-xs font-semibold bg-[#FDF6E3] hover:bg-[#F4EAD2] border border-[#C88A14]/40 text-[#9A6506] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Track Live
              </button>
              <button
                type="button"
                onClick={() => setSelectedBooking(b)}
                className="px-3 py-2 text-xs font-semibold bg-[#FBF8F1] hover:bg-[#F4EAD2] border border-[#E8DFCE] text-[#0B1F3A] rounded-lg cursor-pointer"
              >
                Details
              </button>
              <button
                type="button"
                onClick={() => downloadBookingInvoicePdf(b, settings)}
                className="px-3 py-2 text-xs font-semibold bg-[#0B1F3A] hover:bg-[#143159] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Invoice
              </button>
              {bookingStatusButton(b, setCancelTargetId, (target) => {
                setFeedbackError(null);
                setFeedbackRating(5);
                setFeedbackComment('');
                setFeedbackCity('');
                setFeedbackTarget(target);
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="py-10 bg-[#FBF8F1] min-h-[82vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white border border-[#E8DFCE] border-l-4 border-l-[#C88A14] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0B1F3A]">
              {user ? `Welcome, ${user.name}` : 'Booking Details & Support'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {user ? `${user.email} · ${user.phone}` : 'Guest Booking View'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBookNewTrip}
            className="px-4 py-2.5 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-sm font-bold rounded-lg cursor-pointer"
          >
            Book Another Trip
          </button>
        </div>

        {statusMessage && (
          <div className="bg-[#FDF6E3] border border-[#C88A14]/40 text-[#0B1F3A] px-4 py-3 rounded-xl text-sm flex items-center justify-between">
            <span>{statusMessage}</span>
            <button type="button" onClick={() => setStatusMessage(null)} className="text-xs font-semibold text-[#9A6506] underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 border border-[#E8DFCE] rounded-xl">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#0B1F3A] text-[#F3BA42]'
                  : 'text-slate-600 hover:bg-[#FBF8F1] hover:text-[#0B1F3A]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white border border-[#E8DFCE] rounded-xl p-6">
          {activeTab === 'upcoming' && renderBookingRows(upcomingBookings)}
          {activeTab === 'track' && (
            <TrackMyBooking
              token={token}
              userBookings={bookings}
              initialBookingCode={trackBookingCode || upcomingBookings[0]?.bookingCode || bookings[0]?.bookingCode}
              settings={settings}
            />
          )}
          {activeTab === 'history' && renderBookingRows(historyBookings)}
          {activeTab === 'cancellations' && renderBookingRows(cancellationBookings)}

          {activeTab === 'payments' && (
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] mb-4">Razorpay Payment History</h2>
              {payments.length === 0 ? (
                <p className="text-sm text-slate-500 py-6">No online transactions recorded on your account yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E8DFCE] text-xs text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Booking ID</th>
                        <th className="py-2.5 pr-4">Payment ID</th>
                        <th className="py-2.5 pr-4">Type</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFCE]/60">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums">{p.createdAt.slice(0, 10)}</td>
                          <td className="py-3 pr-4 font-mono text-xs text-[#0B1F3A]">{p.bookingCode}</td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-500">{p.razorpayPaymentId || p.razorpayOrderId}</td>
                          <td className="py-3 pr-4 text-xs">{p.paymentType}</td>
                          <td className="py-3 pr-4 text-xs font-semibold text-emerald-700">{p.status}</td>
                          <td className="py-3 text-right font-bold tabular-nums">{formatINR(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h2 className="text-base font-bold text-[#0B1F3A]">Passenger Profile</h2>
                {!user ? (
                  <p className="text-sm text-slate-500">Sign in to manage your saved profile details.</p>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Mobile Number</label>
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Default Pickup / Billing Address
                      </label>
                      <input
                        type="text"
                        value={profileAddress}
                        onChange={(e) => setProfileAddress(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0B1F3A] hover:bg-[#143159] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Save Profile
                    </button>
                  </>
                )}
              </form>

              {user && (
                <form
                  onSubmit={handleSaveSecurity}
                  className="space-y-4 pt-6 lg:pt-0 lg:border-l lg:border-[#E8DFCE]/70 lg:pl-8"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0B1F3A]">Password & Recovery PIN</h2>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        user.hasRecoveryPin
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {user.hasRecoveryPin ? 'Recovery PIN Active' : 'No Recovery PIN'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Set a Recovery PIN so you can reset your password instantly anytime using Forgot Password.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {user.hasRecoveryPin ? 'Update Recovery PIN (4+ chars)' : 'Set Recovery PIN (4+ chars)'}
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      value={newRecoveryPin}
                      onChange={(e) => setNewRecoveryPin(e.target.value)}
                      placeholder="e.g. 4829"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                    />
                  </div>
                  <div className="pt-2 border-t border-[#E8DFCE]/70 space-y-3">
                    <p className="text-xs font-semibold text-[#0B1F3A]">Change Account Password (Optional)</p>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Current Password</label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Required when changing password"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">New Password</label>
                        <input
                          type="password"
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 6 chars"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Confirm New Password</label>
                        <input
                          type="password"
                          minLength={6}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Repeat password"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-sm font-bold rounded-lg cursor-pointer"
                  >
                    Update Security Settings
                  </button>
                </form>
              )}
            </div>
          )}

          {activeTab === 'support' && (
            <form onSubmit={handleSupportSubmit} className="max-w-lg space-y-4">
              <h2 className="text-base font-bold text-[#0B1F3A]">Contact Dispatch & Customer Support</h2>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Related Booking ID (Optional)</label>
                <input
                  type="text"
                  value={supportBookingCode}
                  onChange={(e) => setSupportBookingCode(e.target.value)}
                  placeholder="VF-2026-..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={supportSubject}
                  onChange={(e) => setSupportSubject(e.target.value)}
                  placeholder="Pickup timing change, invoice copy, luggage request..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E8DFCE] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-sm font-bold rounded-lg cursor-pointer"
              >
                Send to Support Desk
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelTargetId && (
        <div className="fixed inset-0 z-50 bg-[#0B1F3A]/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E8DFCE] max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#0B1F3A]">Request Trip Cancellation</h3>
            <p className="text-xs text-slate-600">
              Our dispatch team will verify the cancellation and process any eligible Razorpay refund.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation..."
              className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#FBF8F1] border border-[#E8DFCE] text-[#0B1F3A] rounded-lg cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = bookings.find((b) => b.id === cancelTargetId);
                  if (target) void handleCancelRequest(target);
                }}
                className="px-4 py-2 text-xs font-semibold bg-red-600 text-white rounded-lg cursor-pointer"
              >
                Submit Cancellation Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Details Drawer Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 bg-[#0B1F3A]/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E8DFCE] max-w-xl w-full p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8DFCE]/70 pb-3">
              <div>
                <p className="text-xs font-mono font-semibold text-[#9A6506]">{selectedBooking.bookingCode}</p>
                <h3 className="text-lg font-bold text-[#0B1F3A]">{selectedBooking.vehicleName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-2 text-slate-500 hover:bg-[#FBF8F1] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FBF8F1] border border-[#E8DFCE]/70 p-4 rounded-lg">
              <div>
                <p className="text-slate-500">Journey Date & Time</p>
                <p className="font-semibold text-[#0B1F3A] tabular-nums">
                  {selectedBooking.journeyDate} · {selectedBooking.journeyTime}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Trip Type / Distance</p>
                <p className="font-semibold text-[#0B1F3A] tabular-nums">
                  {selectedBooking.tripType} · {selectedBooking.estimatedDistanceKm} km
                </p>
              </div>
              <div>
                <p className="text-slate-500">Booking Status</p>
                <p className="font-semibold text-[#0B1F3A]">{selectedBooking.bookingStatus}</p>
              </div>
              <div>
                <p className="text-slate-500">Payment Status</p>
                <p className="font-semibold text-emerald-700">{selectedBooking.paymentStatus}</p>
              </div>
            </div>

            <div className="text-xs space-y-1.5 text-slate-600">
              <p><strong className="text-[#0B1F3A]">Pickup:</strong> {selectedBooking.pickupLocation}</p>
              <p><strong className="text-[#0B1F3A]">Destination:</strong> {selectedBooking.dropLocation}</p>
              {selectedBooking.driverName && (
                <p>
                  <strong className="text-[#0B1F3A]">Assigned Driver:</strong> {selectedBooking.driverName} ({selectedBooking.driverPhone})
                </p>
              )}
            </div>

            <div className="border-t border-[#E8DFCE]/70 pt-3 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Total Fare / Paid</p>
                <p className="text-base font-bold text-[#0B1F3A] tabular-nums">
                  {formatINR(selectedBooking.totalFare)} / {formatINR(selectedBooking.paidAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadBookingInvoicePdf(selectedBooking, settings)}
                className="px-4 py-2 bg-[#0B1F3A] hover:bg-[#143159] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Invoice PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Completed Service Feedback Modal */}
      {feedbackTarget && (
        <div className="fixed inset-0 z-50 bg-[#0B1F3A]/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleFeedbackSubmit}
            className="bg-white rounded-xl border border-[#E8DFCE] max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-mono font-semibold text-[#9A6506]">{feedbackTarget.bookingCode}</p>
                <h3 className="text-lg font-bold text-[#0B1F3A]">Rate Your Completed Trip</h3>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackTarget(null)}
                className="p-1.5 text-slate-500 hover:bg-[#FBF8F1] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              {feedbackTarget.vehicleName} · {feedbackTarget.pickupLocation} → {feedbackTarget.dropLocation}
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Star Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedbackRating(star)}
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      feedbackRating >= star
                        ? 'bg-amber-50 border-amber-300 text-[#E0A326]'
                        : 'bg-white border-[#E8DFCE] text-slate-300'
                    }`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold text-[#0B1F3A]">{feedbackRating} / 5</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                City / Role (Optional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={feedbackCity}
                onChange={(e) => setFeedbackCity(e.target.value)}
                placeholder="e.g. Family Traveller · Visakhapatnam"
                className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg text-[#0B1F3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Your Feedback *
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={600}
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder="Share your experience — published directly on our website..."
                className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg text-[#0B1F3A]"
              />
            </div>

            {feedbackError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {feedbackError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeedbackTarget(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#FBF8F1] border border-[#E8DFCE] text-[#0B1F3A] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={feedbackSubmitting}
                className="px-4 py-2 text-xs font-bold bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {feedbackSubmitting ? 'Publishing...' : 'Publish Feedback'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

function bookingStatusButton(
  b: Booking,
  onRequestCancel: (id: string) => void,
  onOpenFeedback: (b: Booking) => void
) {
  if (b.bookingStatus === 'Completed') {
    if (b.feedbackSubmittedAt) {
      return (
        <span className="px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-lg inline-flex items-center gap-1">
          <Star className="w-3.5 h-3.5 fill-current" />
          Reviewed ({b.feedbackRating || 5}★)
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onOpenFeedback(b)}
        className="px-3 py-2 text-xs font-bold text-[#0B1F3A] bg-[#E0A326] hover:bg-[#D19318] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
      >
        <Star className="w-3.5 h-3.5" />
        Leave Feedback
      </button>
    );
  }
  if (!['Cancelled', 'Rejected', 'Cancellation Requested'].includes(b.bookingStatus)) {
    return (
      <button
        type="button"
        onClick={() => onRequestCancel(b.id)}
        className="px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
      >
        Request Cancel
      </button>
    );
  }
  return null;
}
