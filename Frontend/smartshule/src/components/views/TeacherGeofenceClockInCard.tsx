import {geofenceDisplayState,geofenceDisplay} from '../../utils/geofenceDisplay';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../../services/api';
import { GeofenceConfig, TeacherClockInRecord } from '../../types';

interface TeacherGeofenceClockInCardProps {
  teacherName?: string;
  onClockInChange?: (record: TeacherClockInRecord) => void;
  compact?: boolean;
}

function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Radius of Earth in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export const TeacherGeofenceClockInCard: React.FC<TeacherGeofenceClockInCardProps> = ({
  teacherName,
  onClockInChange,
  compact = false,
}) => {
  const [geofence, setGeofence] = useState<GeofenceConfig | null>(null);
  const [clockInRecord, setClockInRecord] = useState<TeacherClockInRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Geolocation state
  const [userCoords, setUserCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const gpsGeneration=useRef(0);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Load geofence config and today's clock in status
  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const [geoRes, todayRes] = await Promise.all([
        apiService.getGeofenceConfig().catch(() => null),
        apiService.getMyTodayClockIn().catch(() => null),
      ]);

      setGeofence(geoRes?.success&&geoRes.data?geoRes.data:null);
      if (todayRes?.data) {
        setClockInRecord(todayRes.data);
      }
    } catch (err: any) {
      console.error('Failed to load geofence data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Acquire live GPS coordinates via browser Geolocation API
  const acquireLocation = useCallback(() => {
    const request=++gpsGeneration.current;
    setUserCoords(null);
    if (!navigator.geolocation) {
      setLocating(false);setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    setLocationError(null);
    setActionError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if(request!==gpsGeneration.current)return;
        setLocationError(null);
        setUserCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setLocating(false);
      },
      (err) => {
        if(request!==gpsGeneration.current)return;
        setUserCoords(null);
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'GPS location access was denied. Please allow location permissions in your browser or device settings to verify you are within the school compound.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setLocationError('Location position is unavailable. Please check your device GPS signal.');
        } else if (err.code === err.TIMEOUT) {
          setLocationError('Location request timed out. Please tap "Refresh Location" to try again.');
        } else {
          setLocationError(err.message || 'Unable to detect GPS position.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 5000,
      }
    );
  }, []);

  useEffect(() => {
    loadInitialData();
    acquireLocation();
    return()=>{gpsGeneration.current++;};
  }, [loadInitialData, acquireLocation]);

  // Distance computation
  const targetLat = geofence?.latitude ?? -0.061234;
  const targetLon = geofence?.longitude ?? 34.721234;
  const radiusMeters = geofence?.geofenceRadius ?? 250;
  const isGeofenceActive = geofence?.geofenceEnabled !== false;

  const distance =
    userCoords != null && geofence
      ? calculateHaversineDistance(
          userCoords.latitude,
          userCoords.longitude,
          targetLat,
          targetLon
        )
      : null;

  const locationState=geofenceDisplayState({configured:!!geofence,enabled:isGeofenceActive,distance,radius:radiusMeters,hasPosition:!!userCoords,locating,error:locationError});
  const locationStyle=geofenceDisplay[locationState];
  const isInsideCompound=locationState==='inside';
  const canClockIn=!!geofence&&(!isGeofenceActive||isInsideCompound);
  const recordedLocationVerified=!!clockInRecord?.clockInTime&&clockInRecord.inCompound&&Number.isFinite(clockInRecord.latitude)&&Number.isFinite(clockInRecord.longitude);

  const isClockedIn = clockInRecord?.status === 'CLOCKED_IN';

  // Handle Clock In / Clock Out
  const handleClockToggle = async (action: 'CLOCK_IN' | 'CLOCK_OUT') => {
    setActionError(null);
    setActionSuccess(null);

    if(action==='CLOCK_IN'&&!geofence){setActionError('School location settings could not be loaded. Refresh GPS to retry.');return;}

    // If geofencing is enabled, ensure we have location and are inside compound
    if (isGeofenceActive && action === 'CLOCK_IN') {
      if (!userCoords) {
        setActionError(
          'Device GPS location is required to verify you are within the school compound. Please enable location permissions.'
        );
        acquireLocation();
        return;
      }

      if (!isInsideCompound) {
        setActionError(
          `Clock-in blocked: You are currently outside the school compound (${distance}m away). The maximum permitted perimeter radius is ${radiusMeters}m. Teacher clock-in cannot be accessed outside the compound.`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await apiService.clockInTeacher({
        action,
        latitude: userCoords?.latitude,
        longitude: userCoords?.longitude,
        accuracy: userCoords?.accuracy,
      });

      if (res.success && res.data) {
        setClockInRecord(res.data);
        if (onClockInChange) {
          onClockInChange(res.data);
        }
        setActionSuccess(
          action === 'CLOCK_IN'
            ? isInsideCompound&&res.data.inCompound ? `Successfully clocked in! Location verified inside school compound (${res.data.distanceMeters ?? distance}m from center).` : 'Successfully clocked in.'
            : 'Successfully clocked out for today.'
        );
      } else {
        setActionError(res.message || 'Clock-in action failed.');
      }
    } catch (err: any) {
      setActionError(
        err.message ||
          'Failed to record clock-in. Ensure you are physically inside the school compound.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (compact) {
    return (
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 shadow-xs border border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white shadow-xs shrink-0 ${
              isClockedIn ? 'bg-primary' : 'bg-surface-container text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[24px]">
              {isClockedIn ? 'alarm_on' : 'schedule'}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-on-surface">Clock Station</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  isClockedIn
                    ? 'bg-emerald-100 text-emerald-800'
                    : clockInRecord?.status === 'CLOCKED_OUT'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                {isClockedIn
                  ? `Clocked In (${clockInRecord?.clockInTime || 'Active'})`
                  : clockInRecord?.status === 'CLOCKED_OUT'
                  ? `Clocked Out (${clockInRecord?.clockOutTime || 'Ended'})`
                  : 'Not Clocked In'}
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5 truncate">
              {actionError ? (
                <span className="text-rose-600 font-medium">{actionError}</span>
              ) : actionSuccess ? (
                <span className="text-emerald-700 font-medium">{actionSuccess}</span>
              ) : isClockedIn ? (
                `Clocked in at ${clockInRecord?.clockInTime || '--:--'} • Active on duty`
              ) : clockInRecord?.status === 'CLOCKED_OUT' ? (
                `Shift ended at ${clockInRecord?.clockOutTime || '--:--'}`
              ) : (
                'Daily attendance verification'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isClockedIn ? (
            <button
              onClick={() => handleClockToggle('CLOCK_IN')}
              disabled={submitting || (locating && isGeofenceActive) || !canClockIn}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs text-white transition-all shadow-xs cursor-pointer disabled:opacity-60 ${isInsideCompound?'bg-emerald-700 hover:bg-emerald-800':'bg-primary hover:bg-primary-container'}`}
              title="Record Clock-In"
            >
              <span className={`material-symbols-outlined text-[18px] ${submitting || locating ? 'animate-spin' : ''}`}>
                {submitting || locating ? 'progress_activity' : 'login'}
              </span>
              <span>{submitting ? 'Clocking In...' : locating&&isGeofenceActive ? 'Verifying...' : 'Clock In'}</span>
            </button>
          ) : (
            <button
              onClick={() => handleClockToggle('CLOCK_OUT')}
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-rose-700 hover:bg-rose-800 text-white transition-all shadow-xs cursor-pointer disabled:opacity-60"
              title="Record Clock-Out"
            >
              <span className={`material-symbols-outlined text-[18px] ${submitting ? 'animate-spin' : ''}`}>
                {submitting ? 'progress_activity' : 'logout'}
              </span>
              <span>{submitting ? 'Clocking Out...' : 'Clock Out'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/30 space-y-5">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-container">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white shadow-sm ${
              isInsideCompound ? 'bg-primary' : 'bg-rose-700'
            }`}
          >
            <span className="material-symbols-outlined text-2xl">
              {isInsideCompound ? 'share_location' : 'wrong_location'}
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-on-surface">
                School Compound Geofence Clock-In
              </h2>
            </div>
          </div>
        </div>

        {/* Live Radar Pill */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={()=>{void loadInitialData();acquireLocation();}}
            disabled={locating}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-xs font-semibold text-on-surface transition-all cursor-pointer disabled:opacity-60"
            title="Refresh current GPS position"
          >
            <span
              className={`material-symbols-outlined text-[16px] text-primary ${
                locating ? 'animate-spin' : ''
              }`}
            >
              sync
            </span>
            <span>{locating ? 'Locating...' : 'Refresh GPS'}</span>
          </button>
        </div>
      </div>

      {/* Geofence Radar Status Card */}
      <div
        className={`rounded-xl p-4 border transition-all ${locationStyle.panel}`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 relative">
              <span
                className={`material-symbols-outlined text-3xl ${locationStyle.iconStyle}`}
              >
                {locationStyle.icon}
              </span>
              {isInsideCompound && !locating && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500"></span>
                </span>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold">
                  {locationStyle.title}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${locationStyle.badgeStyle}`}
                >
                  {locationStyle.badge}
                </span>
              </div>

              <p className="text-xs mt-1 leading-relaxed">
                {locationState==='locating' ? (
                  'Communicating with device satellite/network receivers to verify your proximity to the school compound...'
                ) : locationState==='disabled' ? (
                  'Your school has disabled GPS verification. Clock-in follows the school attendance policy.'
                ) : locationState==='unavailable' ? (
                  'Refresh GPS to reload the school location settings. Clock-in is locked until settings are available.'
                ) : locationState==='unknown' ? (
                  'Allow GPS access and refresh your location to verify the school boundary. Clock-in is locked.'
                ) : isInsideCompound ? (
                  <>
                    Your position is <strong>{distance ?? 0}m</strong> from the school compound center (boundary radius is <strong>{radiusMeters}m</strong>). Clock-in is unlocked.
                  </>
                ) : (
                  <>
                    You are currently <strong>{distance ?? 'unknown'}m away</strong> from the school grounds.
                    {isGeofenceActive?'Clock-in is locked outside the compound.':'GPS restrictions are disabled by the school attendance policy.'}
                  </>
                )}
              </p>

              {/* Coordinates Info Chips */}
              <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[11px] font-data-mono">
                {geofence&&<span className="px-2 py-1 rounded bg-white/70 border border-current/15 inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[13px]">school</span>
                  <span>Center: {targetLat.toFixed(5)}, {targetLon.toFixed(5)} (±{radiusMeters}m)</span>
                </span>}
                {userCoords && (
                  <span className="px-2 py-1 rounded bg-white/70 border border-current/15 inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px]">my_location</span>
                    <span>My GPS: {userCoords.latitude.toFixed(5)}, {userCoords.longitude.toFixed(5)}{userCoords.accuracy ? ` (±${Math.round(userCoords.accuracy)}m)` : ''}</span>
                  </span>
                )}
                {distance != null && (
                  <span
                    className={`px-2 py-1 rounded font-bold inline-flex items-center gap-1 ${
                      isInsideCompound
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-primary/10 text-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[13px]">straighten</span>
                    <span>Distance: {distance} meters</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Trigger in Banner */}
          <div className="shrink-0 flex flex-col sm:flex-row items-center gap-2">
            {!isClockedIn ? (
              <button
                onClick={() => handleClockToggle('CLOCK_IN')}
                disabled={submitting || (locating && isGeofenceActive) || !canClockIn}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm cursor-pointer disabled:cursor-not-allowed ${
                  canClockIn && !submitting
                    ? isInsideCompound?'bg-emerald-700 hover:bg-emerald-800 text-white hover:shadow-md':'bg-primary hover:bg-primary-container text-white hover:shadow-md'
                    : 'bg-surface-container-high text-gray-700'
                }`}
                title={
                  !canClockIn
                    ? 'Clock-in locked until your location is verified'
                    : isInsideCompound?'Clock in with GPS verification':'Clock in under the school attendance policy'
                }
              >
                <span className="material-symbols-outlined text-[18px]">
                  {canClockIn ? 'login' : 'lock'}
                </span>
                <span>
                  {submitting
                    ? 'Verifying...'
                    : !canClockIn
                    ? locationState==='outside'?'Clock-In Locked (Outside)':'Clock-In Locked'
                    : isInsideCompound?'Clock In (GPS Verified)':'Clock In'}
                </span>
              </button>
            ) : (
              <button
                onClick={() => handleClockToggle('CLOCK_OUT')}
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-rose-700 hover:bg-rose-800 text-white transition-all shadow-sm cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span>{submitting ? 'Updating...' : 'Clock Out for Today'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Messages */}
      {locationError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-amber-600 text-[18px]">warning</span>
          <span>{locationError}</span>
        </div>
      )}

      {actionError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-600 text-[18px]">block</span>
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 bg-primary-fixed border border-primary rounded-xl text-on-primary-fixed text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[18px]">check_circle</span>
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Clock-In Log Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        {/* Card 1: Today Attendance Status */}
        <div className="p-4 rounded-xl bg-surface-container-high/40 border border-outline-variant/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-on-surface-variant font-semibold">
              <span>Today's Status</span>
              <span className="material-symbols-outlined text-[18px] text-primary">badge</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`w-3 h-3 rounded-full ${
                  isClockedIn ? 'bg-teal-600' : 'bg-gray-400'
                }`}
              ></span>
              <span className="text-sm font-bold text-on-surface">
                {isClockedIn
                  ? 'Clocked In'
                  : clockInRecord?.status === 'CLOCKED_OUT'
                  ? 'Clocked Out'
                  : 'Not Clocked In Yet'}
              </span>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-on-surface-variant font-data-mono">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </div>
        </div>

        {/* Card 2: Clock In Timestamp */}
        <div className="p-4 rounded-xl bg-surface-container-high/40 border border-outline-variant/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-on-surface-variant font-semibold">
              <span>Clock-In Timestamp</span>
              <span className="material-symbols-outlined text-[18px] text-primary">schedule</span>
            </div>
            <div className="mt-2 text-lg font-bold font-data-mono text-on-surface">
              {clockInRecord?.clockInTime || '--:--'}
            </div>
          </div>
          <div className="mt-3 text-[11px] text-on-surface-variant flex items-center gap-1">
            <span className={`material-symbols-outlined text-[14px] ${recordedLocationVerified?'text-emerald-700':'text-outline'}`}>{recordedLocationVerified?'verified':'schedule'}</span>
            <span>{recordedLocationVerified?'Recorded inside compound':clockInRecord?.clockInTime?'Clock-in recorded':'No clock-in recorded'}</span>
          </div>
        </div>

        {/* Card 3: Clock Out Timestamp */}
        <div className="p-4 rounded-xl bg-surface-container-high/40 border border-outline-variant/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-on-surface-variant font-semibold">
              <span>Clock-Out Timestamp</span>
              <span className="material-symbols-outlined text-[18px] text-rose-700">timer_off</span>
            </div>
            <div className="mt-2 text-lg font-bold font-data-mono text-on-surface">
              {clockInRecord?.clockOutTime || '--:--'}
            </div>
          </div>
          <div className="mt-3 text-[11px] text-on-surface-variant">
            {clockInRecord?.clockOutTime ? 'Shift completed' : isClockedIn?'Active on duty':'No active shift'}
          </div>
        </div>
      </div>
    </div>
  );
};
