"use client";

import { useEffect, useRef, useState } from "react";
import { Alert } from "antd";
import {
  PlusOutlined,
  MinusOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
} from "@ant-design/icons";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "@/styles/contractor/polelinemap.scss";

const GREEN = "#7bb73d";
const display = (value) => value ?? "—";

function MapControls({ expanded, onExpand }) {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() =>
      map.invalidateSize({ pan: false }),
    );
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return (
    <div
      className="cm-pole-map-controls"
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        title="Zoom in"
        aria-label="Zoom in"
        onClick={() => map.zoomIn()}
      >
        <PlusOutlined />
      </button>
      <button
        type="button"
        title="Zoom out"
        aria-label="Zoom out"
        onClick={() => map.zoomOut()}
      >
        <MinusOutlined />
      </button>
      <button
        type="button"
        title={expanded ? "Exit fullscreen" : "Fullscreen"}
        aria-label={expanded ? "Exit fullscreen" : "Fullscreen"}
        aria-pressed={expanded}
        onClick={onExpand}
      >
        {expanded ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
      </button>
    </div>
  );
}

export const PoleLineMap = ({ poles = [] }) => {
  const wrapper = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const sync = () =>
      setExpanded(document.fullscreenElement === wrapper.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  useEffect(() => {
    if (!fallback) return;
    const escape = (e) => {
      if (e.key === "Escape") setFallback(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [fallback]);
  const toggleFullscreen = async () => {
    if (fallback) {
      setFallback(false);
      return;
    }
    if (document.fullscreenElement === wrapper.current) {
      await document.exitFullscreen();
      return;
    }
    try {
      if (!wrapper.current?.requestFullscreen)
        throw new Error("Fullscreen unavailable");
      await wrapper.current.requestFullscreen();
    } catch {
      setFallback(true);
    }
  };
  const points = poles.flatMap((pole) => {
    const c = pole.planned_point?.coordinates;
    if (
      !Array.isArray(c) ||
      c.length < 2 ||
      c.slice(0, 2).some((v) => v == null || v === "")
    )
      return [];
    const [lng, lat] = c.map(Number);
    return Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
      ? [{ pole, position: [lat, lng] }]
      : [];
  });
  if (!points.length)
    return <Alert type="info" showIcon title="No mapped poles available." />;
  const positions = points.map((p) => p.position);
  return (
    <div
      ref={wrapper}
      className={`cm-pole-map${fallback ? " cm-pole-map--expanded" : ""}`}
    >
      <MapContainer
        bounds={positions}
        boundsOptions={{ padding: [40, 40], maxZoom: 17 }}
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
        />
        <MapControls
          expanded={expanded || fallback}
          onExpand={toggleFullscreen}
        />
        {positions.length > 1 && points.length === poles.length && (
          <Polyline
            positions={positions}
            pathOptions={{ color: GREEN, weight: 4, opacity: 1 }}
          />
        )}
        {points.map(({ pole, position }) => (
          <CircleMarker
            key={pole.id}
            center={position}
            radius={7}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: GREEN,
              fillOpacity: 1,
            }}
          >
            <Popup maxWidth={340}>
              <div className="cm-pole-popup">
                <strong>{display(pole.pole_number)}</strong>
                <dl>
                  {[
                    ["Pole type", pole.pole_name],
                    ["Size", pole.pole_size_name],
                    ["Stay count", pole.stay_count],
                    ["Location", pole.location_name],
                    ["Chainage (m)", pole.chainage],
                    ["Deflection (°)", pole.deflection_degrees],
                    ["Latitude", position[0].toFixed(7)],
                    ["Longitude", position[1].toFixed(7)],
                    ["Installation date", pole.planned_installation_date],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{display(value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="cm-pole-map-legend">
        <i /> {points.length} mapped / {poles.length} poles
      </div>
    </div>
  );
};

export default PoleLineMap;
