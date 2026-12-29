"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Automatically fit the map to the selected boundary
function FitGeometry({ geometry, center, bounds }) {
  const map = useMap();

  useEffect(() => {
    if (geometry) {
      try {
        const layer = L.geoJSON(geometry);
        const boundaryBounds = layer.getBounds();

        if (boundaryBounds.isValid()) {
          map.fitBounds(boundaryBounds, {
            padding: [20, 20],
          });
          return;
        }
      } catch (error) {
        console.warn("Unable to fit boundary geometry:", error);
      }
    }

    if (Array.isArray(bounds) && bounds.length === 2) {
      const [[west, south], [east, north]] = bounds;

      if ([west, south, east, north].every(Number.isFinite)) {
        map.fitBounds(
          [
            [south, west],
            [north, east],
          ],
          {
            padding: [20, 20],
          },
        );
        return;
      }
    }

    if (center) {
      map.setView([center.latitude, center.longitude], 9);
    }
  }, [geometry, center, bounds, map]);

  return null;
}

export default function BoundarySummaryMap({ map: mapInfo }) {
  const [geometry, setGeometry] = useState(null);
  const [children, setChildren] = useState(null);

  useEffect(() => {
    let active = true;

    setGeometry(null);
    setChildren(null);

    const getGeoJSON = async (url, setter) => {
      if (!url) return;

      try {
        // For protected API endpoints, replace fetch()
        // with your configured authenticated Axios client.
        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (active) {
          setter(data);
        }
      } catch (error) {
        console.warn("Boundary GeoJSON unavailable:", error);
      }
    };

    getGeoJSON(mapInfo?.geometry_url, setGeometry);

    getGeoJSON(mapInfo?.children_geojson_url, setChildren);

    return () => {
      active = false;
    };
  }, [mapInfo?.geometry_url, mapInfo?.children_geojson_url]);

  if (!mapInfo?.has_geometry && !mapInfo?.center) {
    return (
      <div className="bs-map-empty">No geometry available for this unit</div>
    );
  }

  const center = mapInfo?.center || {
    latitude: -6.8,
    longitude: 39.2,
  };

  return (
    <div className="bs-map">
      <MapContainer
        center={[center.latitude, center.longitude]}
        zoom={8}
        scrollWheelZoom={false}
        style={{
          height: "100%",
          width: "100%",
        }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Selected administrative unit boundary */}
        {geometry && (
          <GeoJSON
            key={`unit-${mapInfo.geometry_url}`}
            data={geometry}
            style={{
              color: "#176b3a",
              weight: 3,
              fillColor: "#7bb73d",
              fillOpacity: 0.27,
            }}
          />
        )}

        {/* Child administrative boundaries */}
        {children && (
          <GeoJSON
            key={`children-${mapInfo.children_geojson_url}`}
            data={children}
            style={{
              color: "#7bb73d",
              weight: 1,
              fillOpacity: 0.05,
            }}
          />
        )}

        <FitGeometry
          geometry={geometry}
          bounds={mapInfo?.bounds}
          center={center}
        />
      </MapContainer>
    </div>
  );
}
