import React, { useState } from 'react';
import { Car } from 'lucide-react';
import { motion } from 'motion/react';
import { Vehicle } from '../types';
import { formatINR } from '../lib/api';

export interface EnrichedVehicle extends Vehicle {
  perKmRate?: number;
  startingHalfDay?: number;
  perDayBusRate?: number;
  driverInfo?: {
    id: string;
    name: string;
    experienceYears: number;
    languages: string[];
  } | null;
}

interface VehicleCardProps {
  vehicle: EnrichedVehicle;
  onViewDetails: (vehicle: EnrichedVehicle) => void;
  onBookNow: (vehicle: EnrichedVehicle) => void;
}

export const VehicleCard: React.FC<VehicleCardProps> = ({
  vehicle,
  onViewDetails,
  onBookNow,
}) => {
  const [imgError, setImgError] = useState(false);
  const primaryImage = vehicle.images?.[0];

  const startingPriceLabel =
    vehicle.fleetGroup === 'Bus' && vehicle.perDayBusRate
      ? `${formatINR(vehicle.perDayBusRate)} / day`
      : `${formatINR(vehicle.perKmRate ?? 14)} / km`;

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="group bg-white border border-[#E8DFCE] hover:border-[#C88A14]/65 hover:shadow-md rounded-xl overflow-hidden flex flex-col transition-shadow duration-200"
    >
      <div className="aspect-[4/3] bg-[#FBF8F1] relative overflow-hidden">
        {primaryImage && !imgError ? (
          <img
            src={primaryImage}
            alt={vehicle.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#FBF8F1] to-[#F4EAD2] text-[#0B1F3A] p-4 text-center">
            <Car className="w-10 h-10 text-[#9A6506] mb-2" />
            <span className="text-sm font-semibold">{vehicle.name}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#9A6506]">
            {vehicle.category}
            <span className="mx-1.5 text-[#E8DFCE]" aria-hidden="true">·</span>
            <span className={vehicle.status === 'Available' ? 'text-emerald-700' : 'text-amber-700'}>
              {vehicle.status}
            </span>
          </p>

          <h3 className="text-lg font-bold text-[#0B1F3A] mt-1 leading-snug">
            {vehicle.name}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{vehicle.model}</p>

          <p className="text-xs text-slate-600 mt-3 leading-relaxed tabular-nums">
            {vehicle.seatingCapacity} Passengers
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            {vehicle.luggageCapacity} Bags
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            {vehicle.ac ? 'AC' : 'Non-AC'}
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            {vehicle.transmission}
          </p>
        </div>

        <div className="pt-4 border-t border-[#E8DFCE]/70 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">Starting from</p>
            <p className="text-base font-bold text-[#0B1F3A] tabular-nums">{startingPriceLabel}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewDetails(vehicle)}
              className="px-3 py-2 text-xs font-semibold text-[#0B1F3A] bg-[#FBF8F1] hover:bg-[#F4EAD2] border border-[#E8DFCE] active:scale-[0.98] rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
            >
              View Details
            </button>
            <button
              type="button"
              onClick={() => onBookNow(vehicle)}
              className="px-3.5 py-2 text-xs font-bold text-[#0B1F3A] bg-[#E0A326] hover:bg-[#D19318] active:scale-[0.98] rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
            >
              Book Now
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
};
