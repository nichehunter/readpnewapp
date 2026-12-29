"use client";

import { useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  ZoomControl,
} from "react-leaflet";
import { regionalCoverage } from "./dashboardData";

import "leaflet/dist/leaflet.css";

const getCoverageColor = (coverage) => {
  if (coverage < 40) return "#dc2626";
  if (coverage < 55) return "#f97316";
  if (coverage < 70) return "#facc15";
  if (coverage < 85) return "#78b83d";
  return "#16a34a";
};

export default function ElectrificationHeatmap({ selectedMetric = "gap" }) {
  const regions = useMemo(
    () =>
      regionalCoverage.map((region) => ({
        ...region,
        gap: region.total - region.electrified,
      })),
    [],
  );

  return (
    <div className="rea-heatmap">
      <MapContainer
        center={[-6.1, 35.2]}
        zoom={6}
        minZoom={5}
        maxZoom={12}
        zoomControl={false}
        scrollWheelZoom={false}
        className="rea-heatmap__map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <ZoomControl position="bottomright" />

        {regions.map((region) => {
          const isGap = selectedMetric === "gap";

          const intensity = isGap
            ? region.gap / region.total
            : region.coverage / 100;

          const color = isGap ? getCoverageColor(region.coverage) : "#16a34a";

          return (
            <CircleMarker
              key={region.name}
              center={[region.lat, region.lng]}
              radius={10 + intensity * 22}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: 0.3 + intensity * 0.28,
                opacity: 0.85,
                weight: 1.5,
              }}
            >
              <Popup>
                <div className="rea-heatmap__popup">
                  <strong>{region.name}</strong>
                  <div>
                    Coverage: <b>{region.coverage}%</b>
                  </div>
                  <div>Electrified: {region.electrified.toLocaleString()}</div>
                  <div>Not electrified: {region.gap.toLocaleString()}</div>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      <div className="rea-heatmap__legend">
        <span>Electrification coverage</span>
        <div className="rea-heatmap__legend-scale">
          <i style={{ background: "#dc2626" }} />
          <i style={{ background: "#f97316" }} />
          <i style={{ background: "#facc15" }} />
          <i style={{ background: "#78b83d" }} />
          <i style={{ background: "#16a34a" }} />
        </div>
        <div className="rea-heatmap__legend-labels">
          <span>Low coverage</span>
          <span>High coverage</span>
        </div>
      </div>
    </div>
  );
}
