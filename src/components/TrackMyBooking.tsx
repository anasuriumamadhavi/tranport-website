import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  Navigation,
  Phone,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  Booking,
  BookingTrackingSnapshot,
  BookingTrackingStage,
  WebsiteSettings,
} from '../types';
import { apiFetch } from '../lib/api';

interface TrackMyBookingProps {
  token: string | null;
  userBookings?: Booking[];
  initialBookingCode?: string;
  settings?: WebsiteSettings | null;
}

const TRACKING_STAGES: Array<{
  stage: BookingTrackingStage;
  stepNumber: number;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    stage: 'Confirmed',
    stepNumber: 1,
    title: 'Confirmed',
    subtitle: 'Booking verified & vehicle reserved',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  {
    stage: 'Dispatched',
    stepNumber: 2,
    title: 'Dispatched',
    subtitle: 'Vehicle & chauffeur assigned from depot',
    icon: <Car className="w-4 h-4" />,
  },
  {
    stage: 'In-Transit',
    stepNumber: 3,
    title: 'In-Transit',
    subtitle: 'Trip underway to destination',
    icon: <Navigation className="w-4 h-4" />,
  },
  {
    stage: 'Completed',
    stepNumber: 4,
    title: 'Completed',
    subtitle: 'Journey completed safely',
    icon: <Flag className="w-4 h-4" />,
  },
];

function formatLiveTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return iso;
  }
}

export const TrackMyBooking: React.FC<TrackMyBookingProps> = ({
  token,
  userBookings = [],
  initialBookingCode,
  settings,
}) => {
  const [inputCode, setInputCode] = useState(initialBookingCode || '');
  const [trackedCode, setTrackedCode] = useState(initialBookingCode || '');
  const [tracking, setTracking] = useState<BookingTrackingSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);

  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialBookingCode && initialBookingCode.trim()) {
      const normalized = initialBookingCode.trim().toUpperCase();
      setInputCode(normalized);
      setTrackedCode(normalized);
    }
  }, [initialBookingCode]);

  const fetchSnapshot = useCallback(
    async (bookingId: string) => {
      const cleanId = bookingId.trim();
      if (!cleanId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ tracking: BookingTrackingSnapshot }>(
          `/api/bookings/track?bookingId=${encodeURIComponent(cleanId)}`,
          {},
          token
        );
        setTracking(res.tracking);
      } catch (err) {
        setTracking(null);
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    const cleanId = trackedCode.trim();
    if (!cleanId) return;

    let cancelled = false;
    let abortController: AbortController | null = null;

    const connectStream = async () => {
      if (cancelled) return;
      abortController?.abort();
      abortController = new AbortController();

      try {
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch(
          `/api/bookings/track/stream?bookingId=${encodeURIComponent(cleanId)}`,
          {
            headers,
            signal: abortController.signal,
          }
        );

        if (!res.ok) {
          let errMsg = `Unable to track booking "${cleanId}".`;
          try {
            const data = (await res.json()) as { error?: string };
            if (data.error) errMsg = data.error;
          } catch {
            // keep fallback message
          }
          if (!cancelled) {
            setStreamConnected(false);
            setTracking(null);
            setError(errMsg);
            setLoading(false);
          }
          return;
        }

        if (!res.body) {
          throw new Error('Live stream unavailable');
        }

        if (!cancelled) {
          setStreamConnected(true);
          setError(null);
          setLoading(false);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let splitIndex = buffer.indexOf('\n\n');
          while (splitIndex !== -1) {
            const frame = buffer.slice(0, splitIndex);
            buffer = buffer.slice(splitIndex + 2);
            const dataLine = frame
              .split('\n')
              .find((line) => line.startsWith('data:'));
            if (dataLine) {
              try {
                const parsed = JSON.parse(dataLine.slice(5).trim()) as BookingTrackingSnapshot;
                if (!cancelled) {
                  setTracking(parsed);
                  setError(null);
                }
              } catch {
                // Ignore malformed SSE data frame
              }
            }
            splitIndex = buffer.indexOf('\n\n');
          }
        }
      } catch {
        // Reconnect handled in finally
      }

      if (!cancelled) {
        setStreamConnected(false);
        reconnectTimerRef.current = window.setTimeout(() => {
          void connectStream();
        }, 4000);
      }
    };

    setLoading(true);
    setError(null);
    void connectStream();

    return () => {
      cancelled = true;
      setStreamConnected(false);
      abortController?.abort();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, [trackedCode, token]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputCode.trim().toUpperCase();
    if (!trimmed) {
      setError('Please enter your Booking ID (for example, VF-2026-1042).');
      return;
    }
    if (trimmed === trackedCode) {
      void fetchSnapshot(trimmed);
    } else {
      setTrackedCode(trimmed);
    }
  };

  const quickBookingCodes = userBookings.slice(0, 4).map((b) => b.bookingCode);
  const supportPhone = settings?.supportPhone || '+91 891 274 8800';
  const cleanSupportTel = supportPhone.replace(/[^+\d]/g, '');

  const isTerminated = tracking?.stage === 'Cancelled' || tracking?.stage === 'Rejected';
  const currentStageIndex = tracking?.stageIndex ?? 0;

  return (
    <div className="bg-white border border-[#E8DFCE] border-t-2 border-t-[#C88A14] rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B1F3A]">Track My Booking</h2>
          <p className="text-xs text-slate-500 mt-1">
            Enter your Booking ID to follow real-time dispatch progress from Confirmation through Completion.
          </p>
        </div>

        {tracking && (
          <div className="flex items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
              <span
                className={`w-2 h-2 rounded-full ${
                  streamConnected ? 'bg-emerald-500 animate-pulse' : 'bg-[#E0A326]'
                }`}
                aria-hidden="true"
              />
              {streamConnected ? 'Live updates active' : 'Reconnecting...'}
            </span>
            <button
              type="button"
              onClick={() => void fetchSnapshot(trackedCode)}
              disabled={loading}
              aria-label="Refresh booking status"
              className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-[#FBF8F1] hover:bg-[#F4EAD2] border border-[#E8DFCE] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1">
          <label htmlFor="track-booking-id" className="sr-only">
            Booking ID
          </label>
          <input
            id="track-booking-id"
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="Enter Booking ID (e.g. VF-2026-1042)"
            maxLength={60}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#C88A14]/30 focus:border-[#C88A14]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] px-5 py-2.5 bg-[#E0A326] hover:bg-[#D19318] text-[#0B1F3A] text-sm font-bold rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <Search className="w-4 h-4" />
          {loading ? 'Checking...' : 'Track Trip'}
        </button>
      </form>

      {quickBookingCodes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Your recent bookings:</span>
          {quickBookingCodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setInputCode(code);
                setTrackedCode(code);
              }}
              className={`px-2.5 py-1 rounded-lg font-mono font-semibold border transition-colors cursor-pointer ${
                trackedCode === code
                  ? 'bg-[#0B1F3A] text-[#F3BA42] border-[#C88A14]/60'
                  : 'bg-[#FBF8F1] hover:bg-[#F4EAD2] text-[#0B1F3A] border-[#E8DFCE]'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-xs sm:text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {tracking && (
        <div className="pt-4 border-t border-[#E8DFCE] space-y-5">
          {/* Summary Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FBF8F1] border border-[#E8DFCE] rounded-xl p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#9A6506]">{tracking.bookingCode}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="font-semibold text-[#0B1F3A]">{tracking.stage}</span>
                {tracking.bookingStatus !== tracking.stage && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">{tracking.bookingStatus}</span>
                  </>
                )}
              </div>
              <h3 className="text-base font-bold text-[#0B1F3A]">
                {tracking.vehicleName}{' '}
                <span className="text-xs font-medium text-slate-500">({tracking.vehicleCategory})</span>
              </h3>
              <p className="text-xs text-slate-600 tabular-nums">
                {tracking.journeyDate} at {tracking.journeyTime} · {tracking.tripType} ·{' '}
                {tracking.estimatedDistanceKm} km ({tracking.estimatedDurationText})
              </p>
            </div>

            <div className="text-left sm:text-right text-xs text-slate-500 tabular-nums">
              <p>Last status update</p>
              <p className="font-semibold text-[#0B1F3A] mt-0.5">{formatLiveTime(tracking.updatedAt)}</p>
            </div>
          </div>

          {/* Pending / Cancelled / Rejected Banner */}
          {tracking.stage === 'Pending' && (
            <div className="bg-amber-50 border border-amber-200 text-amber-950 px-4 py-3 rounded-lg text-xs flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#9A6506] shrink-0 mt-0.5" />
              <span>
                <strong>Awaiting Dispatch Confirmation:</strong> Our team is verifying vehicle availability. This view will advance automatically once Confirmed.
              </span>
            </div>
          )}

          {tracking.stage === 'Cancellation Requested' && (
            <div className="bg-amber-50 border border-amber-200 text-amber-950 px-4 py-3 rounded-lg text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#9A6506] shrink-0 mt-0.5" />
              <span>
                <strong>Cancellation Requested:</strong> Dispatch is reviewing your cancellation request.
              </span>
            </div>
          )}

          {isTerminated && (
            <div className="bg-red-50 border border-red-200 text-red-900 px-4 py-3.5 rounded-lg text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold">Trip {tracking.stage}</p>
                <p className="text-xs text-red-800 mt-0.5">
                  This booking is currently marked as {tracking.stage}. Contact our dispatch desk for assistance or rebooking.
                </p>
              </div>
              {cleanSupportTel.length >= 6 && (
                <a
                  href={`tel:${cleanSupportTel}`}
                  className="px-3.5 py-2 bg-white border border-red-200 hover:bg-red-100 text-red-900 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call {supportPhone}
                </a>
              )}
            </div>
          )}

          {/* 4-Stage Real-Time Stepper (Confirmed -> Dispatched -> In-Transit -> Completed) */}
          {!isTerminated && (
            <div aria-label="Trip status progression" className="py-2">
              {/* Desktop Horizontal Stepper */}
              <div className="hidden md:grid md:grid-cols-4 gap-3 relative">
                {TRACKING_STAGES.map((item, index) => {
                  const isCompleted = currentStageIndex > item.stepNumber || (item.stepNumber === 4 && currentStageIndex === 4);
                  const isCurrent = currentStageIndex === item.stepNumber && currentStageIndex < 4;
                  const isReached = currentStageIndex >= item.stepNumber;
                  const hasNextReached = currentStageIndex > item.stepNumber;

                  return (
                    <div key={item.stage} className="relative flex flex-col items-start">
                      <div className="flex items-center w-full mb-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${
                            isCompleted
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : isCurrent
                              ? 'bg-[#0B1F3A] border-[#C88A14] text-[#F3BA42] ring-4 ring-[#C88A14]/20'
                              : 'bg-white border-[#E8DFCE] text-slate-400'
                          }`}
                        >
                          {item.icon}
                        </div>
                        {index < TRACKING_STAGES.length - 1 && (
                          <div className="flex-1 h-0.5 mx-2 bg-[#E8DFCE] rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                hasNextReached ? 'w-full bg-emerald-600' : isCurrent ? 'w-1/2 bg-[#C88A14]' : 'w-0'
                              }`}
                            />
                          </div>
                        )}
                      </div>
                      <p
                        className={`text-sm font-bold ${
                          isReached ? 'text-[#0B1F3A]' : 'text-slate-400'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">{item.subtitle}</p>
                    </div>
                  );
                })}
              </div>

              {/* Mobile Vertical Timeline */}
              <div className="md:hidden space-y-3">
                {TRACKING_STAGES.map((item, index) => {
                  const isCompleted = currentStageIndex > item.stepNumber || (item.stepNumber === 4 && currentStageIndex === 4);
                  const isCurrent = currentStageIndex === item.stepNumber && currentStageIndex < 4;
                  const isReached = currentStageIndex >= item.stepNumber;

                  return (
                    <div key={item.stage} className="flex items-stretch gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center border-2 shrink-0 ${
                            isCompleted
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : isCurrent
                              ? 'bg-[#0B1F3A] border-[#C88A14] text-[#F3BA42] ring-4 ring-[#C88A14]/20'
                              : 'bg-white border-[#E8DFCE] text-slate-400'
                          }`}
                        >
                          {item.icon}
                        </div>
                        {index < TRACKING_STAGES.length - 1 && (
                          <div
                            className={`w-0.5 flex-1 my-1 ${
                              currentStageIndex > item.stepNumber ? 'bg-emerald-600' : 'bg-[#E8DFCE]'
                            }`}
                          />
                        )}
                      </div>
                      <div className="pb-3">
                        <p className={`text-sm font-bold ${isReached ? 'text-[#0B1F3A]' : 'text-slate-400'}`}>
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.subtitle}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chauffeur & Route Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E8DFCE]/70 text-xs">
            <div className="bg-[#FBF8F1] border border-[#E8DFCE]/70 rounded-lg p-3.5">
              <p className="text-slate-500 font-medium">Chauffeur Assignment</p>
              {tracking.isOwnerView && tracking.driverName ? (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0B1F3A]">{tracking.driverName}</span>
                  {tracking.driverPhone && (
                    <a
                      href={`tel:${tracking.driverPhone.replace(/[^+\d]/g, '')}`}
                      className="text-[#9A6506] font-semibold hover:underline inline-flex items-center gap-1 tabular-nums"
                    >
                      <Phone className="w-3 h-3" />
                      {tracking.driverPhone}
                    </a>
                  )}
                </div>
              ) : (
                <p className="font-semibold text-[#0B1F3A] mt-1">
                  {tracking.driverAssigned ? 'Chauffeur assigned to your trip' : 'Will be assigned prior to dispatch'}
                </p>
              )}
            </div>

            <div className="bg-[#FBF8F1] border border-[#E8DFCE]/70 rounded-lg p-3.5">
              <p className="text-slate-500 font-medium">
                {tracking.isOwnerView ? 'Trip Route' : 'Passenger Privacy Protection'}
              </p>
              {tracking.isOwnerView && tracking.pickupLocation ? (
                <p className="font-semibold text-[#0B1F3A] mt-1">
                  {tracking.pickupLocation} → {tracking.dropLocation}
                </p>
              ) : (
                <p className="text-slate-600 mt-1 leading-relaxed">
                  Sign in with your account to view full pickup/drop addresses and chauffeur phone details.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
