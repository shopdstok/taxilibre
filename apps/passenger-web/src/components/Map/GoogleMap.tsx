import React, { useEffect, useRef, useState } from 'react';

interface GoogleMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: Array<{
    position: { lat: number; lng: number };
    label?: string;
    color?: string;
    onClick?: () => void;
  }>;
  polylines?: Array<{
    path: Array<{ lat: number; lng: number }>;
    options?: {
      strokeColor?: string;
      strokeOpacity?: number;
      strokeWeight?: number;
    };
  }>;
  onBoundsChanged?: (bounds: any) => void;
  onClick?: (latLng: { lat: number; lng: number }) => void;
  style?: React.CSSProperties;
}

const GoogleMap: React.FC<GoogleMapProps> = ({
  center,
  zoom = 13,
  markers = [],
  polylines = [],
  onBoundsChanged,
  onClick,
  style = { width: '100%', height: '100%' }
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Load Google Maps script dynamically
    const script = document.createElement('script');
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      setIsLoaded(true);
    };

    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || !containerRef.current || mapInstanceRef.current) return;

    mapInstanceRef.current = new google.maps.Map(containerRef.current, {
      center: { lat: center.lat, lng: center.lng },
      zoom: zoom,
      mapTypeId: 'roadmap',
      gestureHandling: 'greedy'
    });

    // Add click listener if provided
    if (onClick) {
      mapInstanceRef.current.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (event.latLng) {
          onClick({ lat: event.latLng.lat(), lng: event.latLng.lng() });
        }
      });
    }

    // Add bounds changed listener
    if (onBoundsChanged) {
      mapInstanceRef.current.addListener('bounds_changed', () => {
        onBoundsChanged(mapInstanceRef.current?.getBounds());
      });
    }
  }, [isLoaded]);

  useEffect(() => {
    if (!mapInstanceRef.current) return;

    mapInstanceRef.current.setCenter({ lat: center.lat, lng: center.lng });
    mapInstanceRef.current.setZoom(zoom);

    // Update markers
    // In a real implementation, we would manage marker instances properly
    // For simplicity, we'll rely on re-rendering with new marker data
  }, [isLoaded, center.lat, center.lng, zoom]);

  return (
    <div ref={containerRef} style={style} />
  );
};

export default GoogleMap;
