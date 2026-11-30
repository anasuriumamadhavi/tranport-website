import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Headphones,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  FeaturedDestination,
  GalleryCategory,
  GalleryItem,
  PricingConfig,
  Review,
  TravelPackage,
  TravelService,
  TripType,
  UserProfile,
  VehicleCategory,
  WebsiteSettings,
} from './types';
import { apiFetch, formatINR } from './lib/api';
import { ActivePage, Header } from './components/Header';
import { HeroBannerSlider } from './components/HeroBannerSlider';
import { Footer } from './components/Footer';
import { EnrichedVehicle, VehicleCard } from './components/VehicleCard';
import { VehicleDetailsModal } from './components/VehicleDetailsModal';
import { BookingPrefill, BookingWizard } from './components/BookingWizard';
import { CustomerDashboard } from './components/CustomerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminActionPage } from './components/AdminActionPage';
import { EnquiryReplyPage } from './components/EnquiryReplyPage';
import { FeedbackPage } from './components/FeedbackPage';
import { AuthView } from './components/AuthView';
import { ServicesPage } from './components/ServicesPage';
import { GalleryPage } from './components/GalleryPage';
import { DestinationsPage } from './components/DestinationsPage';
import { PopularDestinationsScroller } from './components/PopularDestinationsScroller';
import {
  DepotLocationMap,
  MapsProvider,
  PlaceAutocompleteInput,
  PlaceValue,
} from './components/MapsComponents';
import { WhatsAppWidget } from './components/WhatsAppWidget';
import { FloatingCallButton } from './components/FloatingCallButton';
import { PassengerCountInput } from './components/PassengerCountInput';
import { PackagesPage } from './components/PackagesPage';
import { SocialMediaSymbols } from './components/SocialMediaSymbols';
import { MobileBottomNav } from './components/MobileBottomNav';

interface CategorySummary {
  category: VehicleCategory;
  fleetGroup: 'Car' | 'Bus';
  subtitle: string;
  count: number;
  availableCount: number;
  startingPerKm: number;
  startingHalfDay: number;
  startingPerDayBus: number;
  sampleImage: string;
}

const SERVICES_LIST: Array<{
  num: string;
  title: string;
  desc: string;
  tripType: TripType;
  defaultCategory: VehicleCategory | 'All';
}> = [
  {
    num: '01',
    title: 'Local City Travel',
    desc: 'Flexible 4-hour and 8-hour chauffeur-driven city packages for errands, meetings, and day itineraries.',
    tripType: 'Local Rental',
    defaultCategory: 'Cars',
  },
  {
    num: '02',
    title: 'Outstation Trips',
    desc: 'One-way and multi-day intercity highway travel in inspected sedans, SUVs, and touring coaches.',
    tripType: 'Round Trip',
    defaultCategory: 'SUVs',
  },
  {
    num: '03',
    title: 'Airport Pickup & Drop',
    desc: 'Punctual terminal pickups with flight-tracking buffer time and dedicated luggage capacity.',
    tripType: 'Airport Transfer',
    defaultCategory: 'Cars',
  },
  {
    num: '04',
    title: 'Family Trips',
    desc: 'Spacious 7-seater MPVs and 12–17 seater Tempo Travellers built for relaxed multi-generational travel.',
    tripType: 'Round Trip',
    defaultCategory: 'SUVs',
  },
  {
    num: '05',
    title: 'Corporate Transportation',
    desc: 'Executive saloons for visiting leadership and daily 24-seater employee shuttle operations.',
    tripType: 'Local Rental',
    defaultCategory: 'Premium Cars',
  },
  {
    num: '06',
    title: 'Wedding Transportation',
    desc: 'Coordinated bridal luxury cars and guest shuttle fleets ensuring smooth venue transfers.',
    tripType: 'Round Trip',
    defaultCategory: 'Premium Cars',
  },
  {
    num: '07',
    title: 'Group Travel',
    desc: 'Comfortable pushback Tempo Travellers and multi-axle Volvo coaches for reunions and tours.',
    tripType: 'Round Trip',
    defaultCategory: 'Tempo Travellers',
  },
  {
    num: '08',
    title: 'Event Transportation',
    desc: 'Dedicated conference, exhibition, and concert fleet dispatch with on-site coordinator support.',
    tripType: 'Local Rental',
    defaultCategory: 'Luxury Buses',
  },
  {
    num: '09',
    title: 'School & College Transportation',
    desc: 'Safety-certified 24 to 52 seater coaches with speed governors for educational excursions.',
    tripType: 'Round Trip',
    defaultCategory: 'Large Passenger Buses',
  },
];

function extractInitialQueryHexToken(paramName: string): string | null {
  try {
    const raw = new URLSearchParams(window.location.search).get(paramName)?.trim() || '';
    return /^[a-f0-9]{32,128}$/i.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

function getOrCreateVisitorSessionId(fallbackRef: React.MutableRefObject<string | null>): string {
  if (fallbackRef.current) return fallbackRef.current;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `v-${crypto.randomUUID()}`
      : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  try {
    const existing = window.sessionStorage.getItem('vjt_visitor_session');
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      fallbackRef.current = existing;
      return existing;
    }
    window.sessionStorage.setItem('vjt_visitor_session', generated);
  } catch {
    // Ignore storage access errors
  }
  fallbackRef.current = generated;
  return generated;
}

export default function App() {
  const [pendingAdminActionToken, setPendingAdminActionToken] = useState<string | null>(() =>
    extractInitialQueryHexToken('adminAction')
  );
  const [pendingEnquiryReplyToken, setPendingEnquiryReplyToken] = useState<string | null>(() =>
    extractInitialQueryHexToken('enquiryReply')
  );
  const [pendingFeedbackToken, setPendingFeedbackToken] = useState<string | null>(() =>
    extractInitialQueryHexToken('feedback')
  );
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    extractInitialQueryHexToken('adminAction')
      ? 'admin-action'
      : extractInitialQueryHexToken('enquiryReply')
      ? 'enquiry-reply'
      : extractInitialQueryHexToken('feedback')
      ? 'feedback'
      : 'home'
  );
  const [adminPreferredTab, setAdminPreferredTab] = useState<'overview' | 'bookings' | 'enquiries'>('overview');
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Auth held strictly in React memory
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  // Fleet & Public Data
  const [vehicles, setVehicles] = useState<EnrichedVehicle[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [servicesList, setServicesList] = useState<TravelService[]>([]);
  const [destinationsList, setDestinationsList] = useState<FeaturedDestination[]>([]);
  const [packagesList, setPackagesList] = useState<TravelPackage[]>([]);
  const [galleryInitialCategory, setGalleryInitialCategory] = useState<GalleryCategory | 'All'>('All');
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [loadingFleet, setLoadingFleet] = useState(true);

  // Modals & Prefills
  const [detailsVehicle, setDetailsVehicle] = useState<EnrichedVehicle | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill | undefined>(undefined);

  // Hero Search Bar State
  const today = new Date().toISOString().slice(0, 10);
  const [heroPickup, setHeroPickup] = useState<PlaceValue>({
    address: 'Visakhapatnam International Airport (VTZ), Vizag',
    lat: 17.7212,
    lng: 83.2245,
  });
  const [heroDrop, setHeroDrop] = useState<PlaceValue>({
    address: 'Araku Valley Hill Station, Visakhapatnam District',
    lat: 18.3273,
    lng: 82.8775,
  });
  const [heroDate, setHeroDate] = useState(today);
  const [heroTime, setHeroTime] = useState('09:00');
  const [heroCategory, setHeroCategory] = useState<string>('All');
  const [heroPassengers, setHeroPassengers] = useState<number>(4);

  // Fleet Listing Filters
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterAc, setFilterAc] = useState<string>('');
  const [filterMinSeats, setFilterMinSeats] = useState<number>(0);
  const [filterMaxPrice, setFilterMaxPrice] = useState<number>(0);
  const [filterAvailableOnly, setFilterAvailableOnly] = useState<boolean>(false);

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState<string | null>(null);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const loadPublicData = async () => {
    setLoadingFleet(true);
    try {
      const [vehRes, catRes, prcRes, revRes, setRes, galRes, srvRes, dstRes, pkgRes] = await Promise.all([
        apiFetch<{ vehicles: EnrichedVehicle[] }>('/api/vehicles'),
        apiFetch<{ categories: CategorySummary[] }>('/api/categories'),
        apiFetch<{ pricing: PricingConfig }>('/api/pricing'),
        apiFetch<{ reviews: Review[] }>('/api/reviews'),
        apiFetch<{ settings: WebsiteSettings }>('/api/settings'),
        apiFetch<{ gallery: GalleryItem[] }>('/api/gallery'),
        apiFetch<{ services: TravelService[] }>('/api/services'),
        apiFetch<{ destinations: FeaturedDestination[] }>('/api/destinations'),
        apiFetch<{ packages: TravelPackage[] }>('/api/packages'),
      ]);
      setVehicles(vehRes.vehicles);
      setCategories(catRes.categories);
      setPricing(prcRes.pricing);
      setReviews(revRes.reviews);
      setSettings(setRes.settings);
      setGalleryItems(galRes.gallery);
      setServicesList(srvRes.services);
      setDestinationsList(dstRes.destinations);
      setPackagesList(pkgRes.packages);
      setHeroPickup((prev) =>
        prev.address === 'Visakhapatnam International Airport (VTZ), Vizag'
          ? {
              address: setRes.settings.defaultPickupAddress,
              lat: setRes.settings.defaultPickupLat,
              lng: setRes.settings.defaultPickupLng,
            }
          : prev
      );
      setHeroDrop((prev) =>
        prev.address === 'Araku Valley Hill Station, Visakhapatnam District'
          ? {
              address: setRes.settings.defaultDropAddress,
              lat: setRes.settings.defaultDropLat,
              lng: setRes.settings.defaultDropLng,
            }
          : prev
      );
    } catch {
      // handled in UI state
    } finally {
      setLoadingFleet(false);
    }
  };

  const visitorIdRef = useRef<string | null>(null);
  const lastTrackedPageRef = useRef<string | null>(null);
  const activePageRef = useRef<ActivePage>(activePage);
  activePageRef.current = activePage;

  useEffect(() => {
    void loadPublicData();
  }, []);

  useEffect(() => {
    const visitorId = getOrCreateVisitorSessionId(visitorIdRef);
    const isPageView = lastTrackedPageRef.current !== activePage;
    lastTrackedPageRef.current = activePage;

    const sendPing = (countView: boolean) => {
      void fetch('/api/visitors/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          page: activePageRef.current,
          isPageView: countView,
        }),
        keepalive: true,
      }).catch(() => {});
    };

    sendPing(isPageView);

    const heartbeatId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendPing(false);
      }
    }, 20_000);

    return () => {
      window.clearInterval(heartbeatId);
    };
  }, [activePage]);

  useEffect(() => {
    const visitorId = getOrCreateVisitorSessionId(visitorIdRef);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetch('/api/visitors/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId,
            page: activePageRef.current,
            isPageView: false,
          }),
          keepalive: true,
        }).catch(() => {});
      }
    };

    const handleLeave = () => {
      const payload = JSON.stringify({ visitorId });
      if (typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/visitors/leave', new Blob([payload], { type: 'application/json' }));
      } else {
        void fetch('/api/visitors/leave', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleLeave);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleLeave);
    };
  }, []);

  useEffect(() => {
    if (!settings) return;
    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && settings.seoDescription) {
      metaDesc.setAttribute('content', settings.seoDescription);
    }
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon && settings.logoUrl) {
      favicon.setAttribute('href', settings.logoUrl);
    }
  }, [settings]);

  const handleNavigate = (page: ActivePage, sectionId?: string) => {
    setActivePage(page);
    if (page === 'fleet') {
      setFilterCategory('');
    }
    if (page === 'gallery' && !sectionId) {
      setGalleryInitialCategory('All');
    }

    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingPrefill({
      category: (heroCategory === 'All' ? 'All' : heroCategory) as VehicleCategory | 'All',
      pickup: heroPickup,
      drop: heroDrop,
      journeyDate: heroDate,
      journeyTime: heroTime,
      passengers: heroPassengers,
      tripType: 'One Way',
    });
    setActivePage('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookVehicle = (veh: EnrichedVehicle) => {
    setDetailsVehicle(null);
    setBookingPrefill({
      category: veh.category,
      selectedVehicleId: veh.id,
      pickup: heroPickup,
      drop: heroDrop,
      journeyDate: heroDate,
      journeyTime: heroTime,
      passengers: Math.min(heroPassengers, veh.seatingCapacity),
      tripType: 'One Way',
    });
    setActivePage('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: contactName,
          phone: contactPhone,
          email: contactEmail,
          subject: 'Homepage Contact & Custom Quote',
          message: contactMessage,
          source: 'Contact Form',
        }),
      });
      setContactStatus(res.message);
      setContactName('');
      setContactPhone('');
      setContactEmail('');
      setContactMessage('');
    } catch (err) {
      setContactStatus((err as Error).message);
    }
  };

  const isListingPage = activePage === 'fleet';

  const filteredListingVehicles = vehicles
    .filter((v) => !filterCategory || v.category === filterCategory)
    .filter((v) => !filterAc || (filterAc === 'true' ? v.ac : !v.ac))
    .filter((v) => v.seatingCapacity >= filterMinSeats)
    .filter((v) => !filterMaxPrice || (v.perKmRate ?? 0) <= filterMaxPrice)
    .filter((v) => !filterAvailableOnly || v.status === 'Available');

  const activeCategoryNames = categories.map((c) => c.category);

  return (
    <MotionConfig reducedMotion="user">
      <MapsProvider>
        <div className="min-h-screen flex flex-col bg-white text-[#0B1F3A] pb-16 lg:pb-0">
          {quotaExceeded && (
            <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
              <span>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-amber-950 hover:text-amber-800"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}

          <Header
            activePage={activePage}
            user={user}
            settings={settings}
            onNavigate={handleNavigate}
            onLogout={() => {
              setToken(null);
              setUser(null);
              setActivePage('home');
            }}
          />

          {settings?.maintenanceMode && (
            <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2.5 text-xs sm:text-sm text-center">
              {settings.maintenanceMessage}
            </div>
          )}

          <main className="flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* HOMEPAGE */}
                {activePage === 'home' && (
                  <>
                    {/* Sliding Hero Banner (Full unobstructed showcase) */}
                    <HeroBannerSlider settings={settings} onNavigate={handleNavigate} />

                    {/* Booking Search Bar Strip below Hero Banner */}
                    <section className="bg-[#FBF8F1] border-b border-[#E8DFCE] py-6 sm:py-8">
                      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <motion.form
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                          onSubmit={handleHeroSearch}
                          className="bg-white rounded-xl p-5 sm:p-6 shadow-sm border border-[#E8DFCE] border-t-2 border-t-[#C88A14]"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
                            <PlaceAutocompleteInput
                              id="hero-pickup"
                              label="Pickup Location"
                              placeholder="Airport, station or city address"
                              value={heroPickup.address}
                              onChange={setHeroPickup}
                              iconType="pickup"
                              className="lg:col-span-2"
                            />
                            <PlaceAutocompleteInput
                              id="hero-drop"
                              label="Drop Location"
                              placeholder="Destination city or venue"
                              value={heroDrop.address}
                              onChange={setHeroDrop}
                              iconType="drop"
                              className="lg:col-span-2"
                            />
                            <div>
                              <label htmlFor="hero-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                                Pickup Date
                              </label>
                              <input
                                id="hero-date"
                                type="date"
                                min={today}
                                value={heroDate}
                                onChange={(e) => setHeroDate(e.target.value)}
                                className="w-full min-h-[44px] px-3 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#C88A14]/30 focus:border-[#C88A14]"
                              />
                            </div>
                            <div>
                              <label htmlFor="hero-time" className="block text-xs font-medium text-slate-600 mb-1.5">
                                Pickup Time
                              </label>
                              <input
                                id="hero-time"
                                type="time"
                                value={heroTime}
                                onChange={(e) => setHeroTime(e.target.value)}
                                className="w-full min-h-[44px] px-3 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#C88A14]/30 focus:border-[#C88A14]"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-[#E8DFCE]/70 items-end">
                            <div>
                              <label htmlFor="hero-type" className="block text-xs font-medium text-slate-600 mb-1.5">
                                Vehicle Type
                              </label>
                              <select
                                id="hero-type"
                                value={heroCategory}
                                onChange={(e) => setHeroCategory(e.target.value)}
                                className="w-full min-h-[44px] px-3 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#C88A14]/30 focus:border-[#C88A14]"
                              >
                                <option value="All">All Available Vehicles</option>
                                {activeCategoryNames.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <PassengerCountInput
                              id="hero-passengers"
                              label="Number of Passengers"
                              value={heroPassengers}
                              onChange={setHeroPassengers}
                              min={1}
                              max={55}
                            />
                            <button
                              type="submit"
                              className="w-full min-h-[44px] py-2.5 px-5 bg-[#E0A326] hover:bg-[#D19318] active:scale-[0.98] text-[#0B1F3A] text-sm font-bold rounded-lg shadow-xs transition-all duration-150 cursor-pointer"
                            >
                              Search Available Vehicles
                            </button>
                          </div>
                        </motion.form>
                      </div>
                    </section>

                    {/* Our Popular Destinations Circular Manual Side-Scrolling Strip */}
                    <PopularDestinationsScroller
                      destinations={destinationsList}
                      selectedDropAddress={heroDrop.address}
                      onSelectDestination={(dest) => {
                        setHeroDrop({
                          address: dest.dropAddress,
                          lat: dest.dropLat,
                          lng: dest.dropLng,
                        });
                        setHeroCategory(dest.recommendedCategory);
                        setHeroPassengers(dest.recommendedPassengers);
                      }}
                      onBookDestination={(dest) => {
                        setBookingPrefill({
                          category: dest.recommendedCategory,
                          tripType: dest.recommendedTripType,
                          pickup: heroPickup,
                          drop: {
                            address: dest.dropAddress,
                            lat: dest.dropLat,
                            lng: dest.dropLng,
                          },
                          journeyDate: heroDate,
                          journeyTime: heroTime,
                          passengers: dest.recommendedPassengers,
                        });
                        setActivePage('booking');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      onExploreAll={() => handleNavigate('destinations')}
                    />

              {/* Vehicle Categories Section (dynamically matches supported company fleet) */}
              <motion.section
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="py-16 bg-white border-b border-[#E8DFCE]/70"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                        Our Owned Fleet Categories
                      </h2>
                      <p className="text-sm text-slate-600 mt-1.5">
                        Every vehicle belongs to our own maintained fleet—inspect capacities and transparent base tariffs.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigate('fleet')}
                      className="text-sm font-semibold text-[#9A6506] hover:text-[#0B1F3A] hover:underline cursor-pointer"
                    >
                      View Our Vehicles →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {categories.map((cat, idx) => (
                      <motion.button
                        key={cat.category}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.15 }}
                        transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] }}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => {
                          setFilterCategory(cat.category);
                          setActivePage('fleet');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-left bg-[#FBF8F1] hover:bg-[#FDF6E3] border border-[#E8DFCE] hover:border-[#C88A14]/70 hover:shadow-sm rounded-xl p-5 transition-colors cursor-pointer flex flex-col justify-between"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#9A6506] tabular-nums">
                            {cat.fleetGroup} Fleet · {cat.availableCount}/{cat.count} Ready
                          </p>
                          <h3 className="text-lg font-bold text-[#0B1F3A] mt-1">{cat.category}</h3>
                          <p className="text-xs text-slate-600 mt-1">{cat.subtitle}</p>
                        </div>
                        <p className="text-sm font-bold text-[#0B1F3A] mt-4 pt-3 border-t border-[#E8DFCE] tabular-nums">
                          {cat.fleetGroup === 'Bus' && cat.startingPerDayBus
                            ? `From ${formatINR(cat.startingPerDayBus)} / day`
                            : `From ${formatINR(cat.startingPerKm)} / km`}
                        </p>
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.section>

              {/* Popular Vehicles */}
              <motion.section
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="py-16 bg-[#FBF8F1]"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                        Popular Fleet Vehicles
                      </h2>
                      <p className="text-sm text-slate-600 mt-1.5">
                        Live rates from our dispatch pricing matrix. Fuel and chauffeur included; tolls and parking at actuals.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigate('fleet')}
                      className="px-4 py-2 text-xs font-semibold bg-white border border-[#E8DFCE] hover:border-[#C88A14]/60 hover:bg-[#FDF6E3] active:scale-[0.98] text-[#0B1F3A] rounded-lg transition-all cursor-pointer"
                    >
                      View Complete Fleet ({vehicles.length})
                    </button>
                  </div>

                  {loadingFleet ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-96 bg-white border border-[#E8DFCE] rounded-xl animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {vehicles.slice(0, 6).map((v, idx) => (
                        <motion.div
                          key={v.id}
                          initial={{ opacity: 0, y: 12 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] }}
                        >
                          <VehicleCard
                            vehicle={v}
                            onViewDetails={setDetailsVehicle}
                            onBookNow={handleBookVehicle}
                          />
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>

              {/* Our Services */}
              <motion.section
                id="services"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="py-16 bg-white border-t border-[#E8DFCE]/70"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
                    <div className="max-w-2xl">
                      <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                        Transportation Services for Every Occasion
                      </h2>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        From solo airport transfers to 52-seater institutional charters, select a service to start your custom booking.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleNavigate('services')}
                        className="px-4 py-2 text-xs font-semibold bg-[#FBF8F1] border border-[#E8DFCE] hover:bg-[#FDF6E3] active:scale-[0.98] text-[#0B1F3A] rounded-lg whitespace-nowrap transition-all cursor-pointer"
                      >
                        Services Overview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNavigate('gallery')}
                        className="text-sm font-semibold text-[#9A6506] hover:text-[#0B1F3A] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Fleet Gallery →
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {(servicesList.length > 0
                      ? servicesList.filter((s) => s.status === 'Active')
                      : SERVICES_LIST
                    ).map((srv, idx) => (
                      <motion.button
                        key={srv.num}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.18), ease: [0.16, 1, 0.3, 1] }}
                        whileHover={{ y: -3 }}
                        onClick={() => {
                          setBookingPrefill({
                            tripType: srv.tripType,
                            category: srv.defaultCategory,
                            pickup: heroPickup,
                            drop: heroDrop,
                            journeyDate: heroDate,
                            journeyTime: heroTime,
                            passengers:
                              typeof (srv as TravelService).defaultPassengers === 'number'
                                ? (srv as TravelService).defaultPassengers
                                : srv.defaultCategory === 'Cars'
                                ? 3
                                : 12,
                          });
                          setActivePage('booking');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-left p-6 rounded-xl border border-[#E8DFCE] hover:border-[#C88A14] hover:shadow-sm bg-white hover:bg-[#FBF8F1]/60 transition-all duration-150 cursor-pointer group"
                      >
                        <p className="text-xs font-mono font-semibold text-[#9A6506]">{srv.num}.</p>
                        <h3 className="text-base font-bold text-[#0B1F3A] mt-1 group-hover:text-[#9A6506] transition-colors">
                          {srv.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-2 leading-relaxed">{srv.desc}</p>
                      </motion.button>
                    ))}
                  </div>

                  {/* Upcoming Services Preview Strip */}
                  {servicesList.some((s) => s.status === 'Upcoming') && (
                    <div className="mt-10 bg-[#FBF8F1] border border-[#E8DFCE] rounded-xl p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#9A6506]">Fleet Expansion Roadmap</p>
                          <h3 className="text-lg font-bold text-[#0B1F3A] mt-0.5">
                            Upcoming Services Launching Soon
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNavigate('services')}
                          className="text-xs font-semibold text-[#9A6506] hover:text-[#0B1F3A] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Pre-Register Priority Access →
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {servicesList
                          .filter((s) => s.status === 'Upcoming')
                          .slice(0, 3)
                          .map((up) => (
                            <motion.button
                              key={up.id}
                              type="button"
                              whileHover={{ y: -2 }}
                              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                              onClick={() => handleNavigate('services')}
                              className="text-left bg-white border border-[#E8DFCE] hover:border-[#C88A14] rounded-lg p-4 transition-colors cursor-pointer"
                            >
                              <p className="text-[11px] font-mono font-semibold text-[#9A6506]">
                                {up.num} · {up.launchWindow || 'Launching Soon'}
                              </p>
                              <p className="text-sm font-bold text-[#0B1F3A] mt-1">{up.title}</p>
                              <p className="text-xs text-slate-600 mt-1 line-clamp-2">{up.desc}</p>
                            </motion.button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.section>

              {/* Curated Travel & Tour Packages Showcase */}
              {packagesList.length > 0 && (
                <motion.section
                  id="packages"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                  className="py-16 bg-[#FBF8F1] border-t border-[#E8DFCE]"
                >
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                      <div className="max-w-2xl">
                        <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                          Curated Travel & Tour Packages
                        </h2>
                        <p className="text-sm text-slate-600 mt-1.5">
                          Ready-to-book Vizag city sightseeing, Araku & Lambasingi getaways, and interstate temple tour packages with transparent starting fares.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleNavigate('packages')}
                        className="px-4 py-2 text-xs font-semibold bg-white border border-[#E8DFCE] hover:border-[#C88A14]/60 hover:bg-[#FDF6E3] active:scale-[0.98] text-[#0B1F3A] rounded-lg whitespace-nowrap transition-all cursor-pointer"
                      >
                        Explore All Packages ({packagesList.length})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                      {(packagesList.filter((p) => p.featured).length > 0
                        ? packagesList.filter((p) => p.featured)
                        : packagesList
                      )
                        .slice(0, 4)
                        .map((pkg, idx) => (
                          <motion.article
                            key={pkg.id}
                            initial={{ opacity: 0, y: 12 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.12 }}
                            transition={{ duration: 0.22, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
                            whileHover={{ y: -4 }}
                            className="group bg-white border border-[#E8DFCE] hover:border-[#C88A14]/60 rounded-xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                          >
                            <div>
                              <div className="aspect-[4/3] bg-[#FBF8F1] overflow-hidden">
                                <img
                                  src={pkg.imageUrl}
                                  alt={pkg.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                                />
                              </div>
                              <div className="p-4 space-y-1.5">
                                <p className="text-[11px] font-semibold text-[#9A6506] tabular-nums">
                                  {pkg.durationLabel} · Up to {pkg.passengerCount} Pax
                                </p>
                                <h3 className="text-base font-bold text-[#0B1F3A] leading-snug">
                                  {pkg.title}
                                </h3>
                                <p className="text-xs text-slate-600 line-clamp-2">{pkg.subtitle}</p>
                              </div>
                            </div>
                            <div className="px-4 pb-4 pt-3 border-t border-[#E8DFCE]/70 flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[11px] text-slate-500">{pkg.recommendedCategory}</p>
                                <p className="text-sm font-extrabold text-[#0B1F3A] tabular-nums">
                                  {formatINR(pkg.packagePriceInr)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setBookingPrefill({
                                    category: pkg.recommendedCategory,
                                    tripType: pkg.recommendedTripType,
                                    pickup: heroPickup,
                                    drop: {
                                      address: pkg.dropAddress,
                                      lat: pkg.dropLat,
                                      lng: pkg.dropLng,
                                    },
                                    journeyDate: heroDate,
                                    journeyTime: heroTime,
                                    passengers: pkg.passengerCount,
                                  });
                                  setActivePage('booking');
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="py-2 px-3 bg-[#E0A326] hover:bg-[#D19318] active:scale-[0.98] text-[#0B1F3A] text-xs font-bold rounded-lg cursor-pointer transition-all duration-150 whitespace-nowrap"
                              >
                                Book Package
                              </button>
                            </div>
                          </motion.article>
                        ))}
                    </div>
                  </div>
                </motion.section>
              )}

              {/* Featured Destinations Showcase */}
              {destinationsList.length > 0 && (
                <motion.section
                  id="destinations"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                  className="py-16 bg-white border-t border-[#E8DFCE]/70"
                >
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                      <div className="max-w-2xl">
                        <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                          Featured Destinations from Visakhapatnam
                        </h2>
                        <p className="text-sm text-slate-600 mt-1.5">
                          Select a popular coastal, hill station, or pilgrimage corridor to auto-fill route coordinates and book a direct vehicle.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleNavigate('destinations')}
                        className="px-4 py-2 text-xs font-semibold bg-[#FBF8F1] border border-[#E8DFCE] hover:bg-[#FDF6E3] active:scale-[0.98] text-[#0B1F3A] rounded-lg whitespace-nowrap transition-all cursor-pointer"
                      >
                        Explore All Destinations ({destinationsList.length})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      {(destinationsList.filter((d) => d.featured).length > 0
                        ? destinationsList.filter((d) => d.featured)
                        : destinationsList
                      )
                        .slice(0, 4)
                        .map((dest, idx) => (
                          <motion.article
                            key={dest.id}
                            initial={{ opacity: 0, y: 12 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.12 }}
                            transition={{ duration: 0.22, delay: Math.min(idx * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
                            whileHover={{ y: -4 }}
                            className="group bg-white border border-[#E8DFCE] hover:border-[#C88A14]/60 rounded-xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                          >
                            <div>
                              <div className="aspect-[4/3] bg-[#FBF8F1] overflow-hidden">
                                <img
                                  src={dest.imageUrl}
                                  alt={dest.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                                />
                              </div>
                              <div className="p-4 space-y-1.5">
                                <p className="text-[11px] font-semibold text-[#9A6506] tabular-nums">
                                  {dest.distanceKm} km · {dest.durationText}
                                </p>
                                <h3 className="text-base font-bold text-[#0B1F3A] leading-snug">
                                  {dest.name}
                                </h3>
                                <p className="text-xs text-slate-600 line-clamp-2">{dest.description}</p>
                              </div>
                            </div>
                            <div className="px-4 pb-4 pt-2 border-t border-[#E8DFCE]/70 space-y-2.5">
                              <p className="text-[11px] font-medium text-slate-500">
                                {dest.recommendedCategory} · {dest.startingEstimateLabel}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setBookingPrefill({
                                    category: dest.recommendedCategory,
                                    tripType: dest.recommendedTripType,
                                    pickup: heroPickup,
                                    drop: {
                                      address: dest.dropAddress,
                                      lat: dest.dropLat,
                                      lng: dest.dropLng,
                                    },
                                    journeyDate: heroDate,
                                    journeyTime: heroTime,
                                    passengers: dest.recommendedPassengers,
                                  });
                                  setActivePage('booking');
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="w-full py-2 px-3 bg-[#0B1F3A] hover:bg-[#143159] border border-[#C88A14]/40 active:scale-[0.98] text-white text-xs font-semibold rounded-lg cursor-pointer transition-all duration-150"
                              >
                                Book Ride to Route
                              </button>
                            </div>
                          </motion.article>
                        ))}
                    </div>
                  </div>
                </motion.section>
              )}

              {/* Why Choose Us + Adjacent Customer Reviews */}
              <motion.section
                id="about"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="py-16 bg-[#FBF8F1] border-t border-[#E8DFCE]"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                    <div className="lg:col-span-5 space-y-4">
                      <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                        {settings?.whyChooseTitle || `Why Choose ${settings?.companyName || 'Vizag Jagan Travels'}?`}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {settings?.whyChooseDescription ||
                          'Unlike third-party aggregator marketplaces, Vizag Jagan Travels owns, services, and dispatches every car and bus in our inventory. You get predictable quality, accountable drivers, and direct pricing.'}
                      </p>
                      <div className="grid grid-cols-2 gap-4 pt-2">
                        <div className="bg-white border border-[#E8DFCE] border-l-4 border-l-[#C88A14] rounded-xl p-4">
                          <p className="text-2xl font-bold text-[#0B1F3A] tabular-nums">
                            {settings?.onTimeMetric || '99.4%'}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">On-time dispatch record</p>
                        </div>
                        <div className="bg-white border border-[#E8DFCE] border-l-4 border-l-[#0B1F3A] rounded-xl p-4">
                          <p className="text-2xl font-bold text-[#0B1F3A] tabular-nums">
                            {settings?.ownedFleetMetric || '100%'}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">Company-owned vehicles</p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        {
                          icon: <Wrench className="w-5 h-5 text-[#9A6506]" />,
                          title: 'Well-Maintained Vehicles',
                          desc: 'Scheduled multi-point garage inspections and sanitized cabins before every trip.',
                        },
                        {
                          icon: <ShieldCheck className="w-5 h-5 text-[#9A6506]" />,
                          title: 'Professional Drivers',
                          desc: 'Full-time uniformed chauffeurs with commercial licenses and highway route mastery.',
                        },
                        {
                          icon: <CheckCircle2 className="w-5 h-5 text-[#9A6506]" />,
                          title: 'Affordable Transparent Pricing',
                          desc: 'Clear upfront itemization of included fare vs. actual highway tolls and parking.',
                        },
                        {
                          icon: <Clock className="w-5 h-5 text-[#9A6506]" />,
                          title: 'On-Time Pickup',
                          desc: 'GPS-tracked vehicle dispatch arriving 15 minutes prior to departure.',
                        },
                        {
                          icon: <ShieldCheck className="w-5 h-5 text-[#C88A14]" />,
                          title: 'Safe & Comfortable Journeys',
                          desc: 'Speed-governed coaches, first-aid kits, and strict dual-driver overnight policies.',
                        },
                        {
                          icon: <Headphones className="w-5 h-5 text-[#9A6506]" />,
                          title: '24/7 Customer Support',
                          desc: 'Live human dispatch coordinators reachable via phone or WhatsApp throughout your trip.',
                        },
                      ].map((item, idx) => (
                        <motion.div
                          key={item.title}
                          initial={{ opacity: 0, y: 10 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.12 }}
                          transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] }}
                          className="bg-white border border-[#E8DFCE] rounded-xl p-5"
                        >
                          <div className="mb-2.5">{item.icon}</div>
                          <h3 className="text-sm font-bold text-[#0B1F3A]">{item.title}</h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                  {/* Customer Reviews */}
                  <div id="reviews" className="pt-8 border-t border-[#E8DFCE]">
                    <h3 className="text-xl font-bold text-[#0B1F3A] mb-6">Verified Passenger Reviews</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {reviews.slice(0, 6).map((rev, idx) => (
                        <motion.article
                          key={rev.id}
                          initial={{ opacity: 0, y: 10 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.15 }}
                          transition={{ duration: 0.2, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                          className="bg-white border border-[#E8DFCE] rounded-xl p-6 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-1 text-[#E0A326] mb-3" aria-label={`${rev.rating} out of 5 stars`}>
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star key={i} className="w-4 h-4 fill-current" />
                              ))}
                            </div>
                            <p className="text-sm text-slate-700 leading-relaxed">“{rev.comment}”</p>
                          </div>
                          <div className="mt-5 pt-4 border-t border-[#E8DFCE]/70">
                            <p className="text-sm font-bold text-[#0B1F3A]">{rev.customerName}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {rev.roleOrCity} · {rev.companyOrTrip}
                            </p>
                          </div>
                        </motion.article>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.section>

              {/* Contact & Google Maps Depot Section */}
              <motion.section
                id="contact"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="py-16 bg-white border-t border-[#E8DFCE]"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                    <div className="lg:col-span-6 space-y-6">
                      <div>
                        <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                          Contact Dispatch & Custom Quotations
                        </h2>
                        <p className="text-sm text-slate-600 mt-2">
                          Need a multi-bus wedding shuttle, corporate contract, or custom multi-city itinerary? Reach our dispatch hub directly.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div className="p-4 bg-[#FBF8F1] rounded-xl border border-[#E8DFCE]">
                          <p className="text-xs text-slate-500 flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-[#9A6506]" /> {settings?.workingHours || '24/7 Dispatch Phone'}
                          </p>
                          <p className="font-bold text-[#0B1F3A] mt-1 tabular-nums">
                            {settings?.supportPhone || '+91 891 274 8800'}
                          </p>
                        </div>
                        <div className="p-4 bg-[#FBF8F1] rounded-xl border border-[#E8DFCE]">
                          <p className="text-xs text-slate-500 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[#9A6506]" /> Bookings Email
                          </p>
                          <p className="font-bold text-[#0B1F3A] mt-1">
                            {settings?.supportEmail || 'dispatch@vizagjagantravels.com'}
                          </p>
                        </div>
                        <div className="p-4 bg-[#FBF8F1] rounded-xl border border-[#E8DFCE] sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#9A6506]" /> Central Garage & Dispatch Hub
                            </p>
                            <p className="font-semibold text-[#0B1F3A] mt-1 text-xs sm:text-sm">
                              {settings?.businessAddress || 'Dwaraka Nagar Main Road, Visakhapatnam, AP 530016'}
                            </p>
                          </div>
                          <a
                            href={`https://wa.me/${(settings?.whatsappNumber || '918912748800').replace(/[^\d]/g, '')}?text=${encodeURIComponent(settings?.whatsappDefaultMessage || 'Hello Vizag Jagan Travels Dispatch')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp Desk
                          </a>
                        </div>
                        <div className="p-4 bg-[#FBF8F1] rounded-xl border border-[#E8DFCE] sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#0B1F3A]">Official Social Media Channels</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Tap any symbol to follow updates, fleet reels, or message dispatch directly.
                            </p>
                          </div>
                          <SocialMediaSymbols settings={settings} variant="light" />
                        </div>
                      </div>

                      <DepotLocationMap
                        lat={settings?.depotLat}
                        lng={settings?.depotLng}
                        companyName={settings?.companyName}
                        address={settings?.businessAddress}
                      />
                    </div>

                    <form
                      onSubmit={handleContactSubmit}
                      className="lg:col-span-6 bg-[#FBF8F1] border border-[#E8DFCE] border-t-2 border-t-[#C88A14] rounded-xl p-6 sm:p-8 space-y-4"
                    >
                      <h3 className="text-lg font-bold text-[#0B1F3A]">Send a Direct Enquiry</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">Full Name *</label>
                          <input
                            type="text"
                            required
                            value={contactName}
                            onChange={(e) => setContactName(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">Mobile Number *</label>
                          <input
                            type="tel"
                            required
                            value={contactPhone}
                            onChange={(e) => setContactPhone(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Email Address</label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Trip Requirements *</label>
                        <textarea
                          rows={4}
                          required
                          value={contactMessage}
                          onChange={(e) => setContactMessage(e.target.value)}
                          placeholder="Tell us your pickup city, destination, travel dates, and passenger count..."
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                        />
                      </div>

                      {contactStatus && (
                        <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
                          {contactStatus}
                        </p>
                      )}

                      <button
                        type="submit"
                        className="w-full py-3 px-5 bg-[#0B1F3A] hover:bg-[#143159] border border-[#C88A14]/40 active:scale-[0.99] text-[#F3BA42] text-sm font-bold rounded-lg transition-all cursor-pointer"
                      >
                        Submit Travel Enquiry
                      </button>
                    </form>
                  </div>
                </div>
              </motion.section>
            </>
          )}

          {/* DEDICATED VEHICLE LISTING PAGE (Our Vehicles) */}
          {isListingPage && (
            <section className="py-10 bg-[#FBF8F1] min-h-[82vh]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                <div className="bg-white border border-[#E8DFCE] border-l-4 border-l-[#C88A14] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A]">
                      Complete Company-Owned Fleet
                    </h1>
                    <p className="text-sm text-slate-600 mt-1">
                      Filter by category, seating capacity, AC preference, price ceiling, and live availability.
                    </p>
                  </div>
                </div>

                {/* Filter Bar */}
                <div className="bg-white border border-[#E8DFCE] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle Category</label>
                    <select
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                    >
                      <option value="">All Categories</option>
                      {categories.map((c) => (
                        <option key={c.category} value={c.category}>
                          {c.category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Min Seating Capacity</label>
                    <select
                      value={filterMinSeats}
                      onChange={(e) => setFilterMinSeats(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                    >
                      <option value={0}>Any Capacity</option>
                      <option value={4}>4+ Passengers</option>
                      <option value={7}>7+ Passengers</option>
                      <option value={12}>12+ Passengers</option>
                      <option value={20}>20+ Passengers</option>
                      <option value={40}>40+ Passengers</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">AC / Non-AC</label>
                    <select
                      value={filterAc}
                      onChange={(e) => setFilterAc(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                    >
                      <option value="">AC & Non-AC</option>
                      <option value="true">Air Conditioned (AC)</option>
                      <option value="false">Non-AC</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Max Per-KM Rate</label>
                    <select
                      value={filterMaxPrice}
                      onChange={(e) => setFilterMaxPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E8DFCE] rounded-lg focus:outline-none focus:border-[#C88A14]"
                    >
                      <option value={0}>No Price Limit</option>
                      <option value={20}>Up to ₹20 / km</option>
                      <option value={35}>Up to ₹35 / km</option>
                      <option value={50}>Up to ₹50 / km</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-[#0B1F3A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filterAvailableOnly}
                        onChange={(e) => setFilterAvailableOnly(e.target.checked)}
                        className="rounded border-slate-300 accent-[#C88A14]"
                      />
                      Available Only
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterCategory('');
                        setFilterAc('');
                        setFilterMinSeats(0);
                        setFilterMaxPrice(0);
                        setFilterAvailableOnly(false);
                      }}
                      className="text-xs font-semibold text-[#9A6506] hover:text-[#0B1F3A] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {filteredListingVehicles.length === 0 ? (
                  <div className="bg-white border border-[#E8DFCE] rounded-xl p-12 text-center">
                    <p className="text-base font-bold text-[#0B1F3A]">No vehicles match these filters</p>
                    <p className="text-xs text-slate-500 mt-1">Clear one or more filters to view all owned vehicles.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredListingVehicles.map((v) => (
                      <VehicleCard
                        key={v.id}
                        vehicle={v}
                        onViewDetails={setDetailsVehicle}
                        onBookNow={handleBookVehicle}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* DEDICATED TRAVEL PACKAGES PAGE */}
          {activePage === 'packages' && (
            <PackagesPage
              packages={packagesList}
              settings={settings}
              onBookPackage={(pkg) => {
                setBookingPrefill({
                  category: pkg.recommendedCategory,
                  tripType: pkg.recommendedTripType,
                  pickup: heroPickup,
                  drop: {
                    address: pkg.dropAddress,
                    lat: pkg.dropLat,
                    lng: pkg.dropLng,
                  },
                  journeyDate: heroDate,
                  journeyTime: heroTime,
                  passengers: pkg.passengerCount,
                });
                setActivePage('booking');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onContactDesk={() => handleNavigate('home', 'contact')}
            />
          )}

          {/* DEDICATED SERVICES PAGE */}
          {activePage === 'services' && (
            <ServicesPage
              services={servicesList}
              settings={settings}
              onBookService={(srv) => {
                setBookingPrefill({
                  tripType: srv.tripType,
                  category: srv.defaultCategory,
                  pickup: heroPickup,
                  drop: heroDrop,
                  journeyDate: heroDate,
                  journeyTime: heroTime,
                  passengers: srv.defaultPassengers,
                });
                setActivePage('booking');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenGallery={(galCat) => {
                setGalleryInitialCategory(galCat || 'All');
                setActivePage('gallery');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onContactDesk={() => handleNavigate('home', 'contact')}
            />
          )}

          {/* DEDICATED FEATURED DESTINATIONS PAGE */}
          {activePage === 'destinations' && (
            <DestinationsPage
              destinations={destinationsList}
              settings={settings}
              onBookDestination={(dest) => {
                setBookingPrefill({
                  category: dest.recommendedCategory,
                  tripType: dest.recommendedTripType,
                  pickup: heroPickup,
                  drop: {
                    address: dest.dropAddress,
                    lat: dest.dropLat,
                    lng: dest.dropLng,
                  },
                  journeyDate: heroDate,
                  journeyTime: heroTime,
                  passengers: dest.recommendedPassengers,
                });
                setActivePage('booking');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreFleet={() => handleNavigate('fleet')}
            />
          )}

          {/* DEDICATED GALLERY PAGE */}
          {activePage === 'gallery' && (
            <GalleryPage
              items={galleryItems}
              initialCategory={galleryInitialCategory}
              settings={settings}
              onBookCategory={(category) => {
                setBookingPrefill({
                  category: category || 'All',
                  pickup: heroPickup,
                  drop: heroDrop,
                  journeyDate: heroDate,
                  journeyTime: heroTime,
                  passengers:
                    category === 'Luxury Buses' || category === 'Large Passenger Buses'
                      ? 40
                      : category === 'Tempo Travellers'
                      ? 14
                      : 4,
                  tripType: 'One Way',
                });
                setActivePage('booking');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExploreServices={() => handleNavigate('services')}
            />
          )}

          {/* BOOKING WORKFLOW */}
          {activePage === 'booking' && (
            <BookingWizard
              prefill={bookingPrefill}
              categories={activeCategoryNames}
              user={user}
              token={token}
              settings={settings}
              onBookingComplete={() => {
                void loadPublicData();
              }}
              onGoToDashboard={() => handleNavigate('customer')}
            />
          )}

          {/* CUSTOMER DASHBOARD */}
          {activePage === 'customer' && (
            <CustomerDashboard
              user={user}
              token={token}
              settings={settings}
              onUpdateUser={setUser}
              onFeedbackSubmitted={(newReview) => {
                setReviews((prev) => [newReview, ...prev.filter((r) => r.id !== newReview.id)]);
                void loadPublicData();
              }}
              onGoToLogin={() => handleNavigate('login')}
              onBookNewTrip={() => handleNavigate('booking')}
            />
          )}

          {/* ADMIN DASHBOARD */}
          {activePage === 'admin' && token && user?.role === 'admin' && (
            <AdminDashboard
              token={token}
              initialTab={adminPreferredTab}
              onFleetUpdated={() => {
                void loadPublicData();
              }}
              onSessionUpdated={(newToken, updatedAdmin) => {
                setToken(newToken);
                setUser(updatedAdmin);
              }}
            />
          )}

          {/* EMAIL ACTION LINK APPROVAL / REJECTION PAGE */}
          {activePage === 'admin-action' && pendingAdminActionToken && (
            <AdminActionPage
              actionToken={pendingAdminActionToken}
              user={user}
              token={token}
              onAdminAuthenticated={(newToken, loggedInAdmin) => {
                setToken(newToken);
                setUser(loggedInAdmin);
              }}
              onLogout={() => {
                setToken(null);
                setUser(null);
              }}
              onOpenDashboard={(preferredTab) => {
                setPendingAdminActionToken(null);
                setAdminPreferredTab(preferredTab);
                if (window.location.search.includes('adminAction=')) {
                  window.history.replaceState({}, '', window.location.pathname);
                }
                void loadPublicData();
                setActivePage(token && user?.role === 'admin' ? 'admin' : 'login');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExit={() => {
                setPendingAdminActionToken(null);
                if (window.location.search.includes('adminAction=')) {
                  window.history.replaceState({}, '', window.location.pathname);
                }
                setActivePage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* ENQUIRY REPLY DESK PAGE (FROM ENQUIRY EMAIL) */}
          {activePage === 'enquiry-reply' && pendingEnquiryReplyToken && (
            <EnquiryReplyPage
              replyToken={pendingEnquiryReplyToken}
              user={user}
              token={token}
              onAdminAuthenticated={(newToken, loggedInAdmin) => {
                setToken(newToken);
                setUser(loggedInAdmin);
              }}
              onLogout={() => {
                setToken(null);
                setUser(null);
              }}
              onOpenDashboard={() => {
                setPendingEnquiryReplyToken(null);
                setAdminPreferredTab('enquiries');
                if (window.location.search.includes('enquiryReply=')) {
                  window.history.replaceState({}, '', window.location.pathname);
                }
                void loadPublicData();
                setActivePage(token && user?.role === 'admin' ? 'admin' : 'login');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExit={() => {
                setPendingEnquiryReplyToken(null);
                if (window.location.search.includes('enquiryReply=')) {
                  window.history.replaceState({}, '', window.location.pathname);
                }
                setActivePage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {/* COMPLETED SERVICE PASSENGER FEEDBACK PAGE */}
          {activePage === 'feedback' && pendingFeedbackToken && (
            <FeedbackPage
              feedbackToken={pendingFeedbackToken}
              onFeedbackPublished={(newReview) => {
                setReviews((prev) => [newReview, ...prev.filter((r) => r.id !== newReview.id)]);
                void loadPublicData();
              }}
              onViewWebsiteReviews={() => {
                setPendingFeedbackToken(null);
                if (window.location.search.includes('feedback=')) {
                  window.history.replaceState({}, '', window.location.pathname);
                }
                void loadPublicData();
                handleNavigate('home', 'reviews');
              }}
            />
          )}

          {/* LOGIN / REGISTER / ADMIN SETUP */}
          {activePage === 'login' && (
            <AuthView
              onAuthenticated={(newToken, loggedInUser) => {
                setToken(newToken);
                setUser(loggedInUser);
                setActivePage(loggedInUser.role === 'admin' ? 'admin' : 'customer');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onTrackGuestBooking={() => handleNavigate('customer')}
            />
          )}
              </motion.div>
            </AnimatePresence>
        </main>

        <Footer settings={settings} onNavigate={handleNavigate} />

        <VehicleDetailsModal
          vehicle={detailsVehicle}
          pricing={pricing}
          onClose={() => setDetailsVehicle(null)}
          onBookNow={handleBookVehicle}
        />

        <div className="fixed bottom-20 right-4 lg:bottom-5 lg:right-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
          <FloatingCallButton settings={settings} />
          <WhatsAppWidget settings={settings} />
        </div>
        <MobileBottomNav
          activePage={activePage}
          user={user}
          onNavigate={(page) => handleNavigate(page)}
        />
      </div>
    </MapsProvider>
  </MotionConfig>
  );
}
