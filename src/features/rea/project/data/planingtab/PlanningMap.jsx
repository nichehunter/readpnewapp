"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  Marker,
  Popup,
  Polyline,
  LayersControl,
  ScaleControl,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

const { Overlay } = LayersControl;

const settlementIcon = L.divIcon({
  className: "rea-planning-map-marker",
  html: `<div class="rea-planning-map-marker__settlement"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const powerSiteIcon = L.divIcon({
  className: "rea-planning-map-marker",
  html: `<div class="rea-planning-map-marker__power">⚡</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

function MapBounds({ gis }) {
  const map = useMap();

  useEffect(() => {
    const boundary = gis?.project_boundary;

    if (boundary?.geometry) {
      try {
        const layer = L.geoJSON(boundary);
        const bounds = layer.getBounds();

        if (bounds.isValid()) {
          map.fitBounds(bounds, {
            padding: [30, 30],
            maxZoom: 14,
          });
          return;
        }
      } catch (error) {
        console.error("Invalid planning boundary:", error);
      }
    }

    if (gis?.center) {
      map.setView(gis.center, gis.zoom || 12);
    }
  }, [map, gis]);

  return null;
}

export default function PlanningMap({ gis }) {
  const [mapStyle, setMapStyle] = useState("satellite");

  const tiles = useMemo(() => {
    if (mapStyle === "street") {
      return {
        url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      };
    }

    return {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution: "Tiles &copy; Esri",
      maxZoom: 19,
    };
  }, [mapStyle]);

  if (!gis) {
    return (
      <div className="rea-planning-dashboard__map-empty">
        No GIS planning data available.
      </div>
    );
  }

  return (
    <div className="rea-planning-dashboard__map-wrapper">
      <MapContainer
        center={gis.center || [-6.7924, 39.2083]}
        zoom={gis.zoom || 12}
        scrollWheelZoom={false}
        zoomControl
        className="rea-planning-dashboard__map"
      >
        <TileLayer
          key={mapStyle}
          url={tiles.url}
          attribution={tiles.attribution}
          maxZoom={tiles.maxZoom}
        />

        <MapBounds gis={gis} />

        <ScaleControl position="bottomright" />

        <LayersControl position="topright">
          {gis.project_boundary && (
            <Overlay checked name="Project Boundary">
              <GeoJSON
                key={JSON.stringify(gis.project_boundary)}
                data={gis.project_boundary}
                style={{
                  color: "#b436d1",
                  weight: 3,
                  fillColor: "#b436d1",
                  fillOpacity: 0.07,
                }}
              />
            </Overlay>
          )}

          <Overlay checked name="Settlements">
            <>
              {(gis.settlements || []).map((item) => (
                <Marker
                  key={item.id}
                  position={[item.latitude, item.longitude]}
                  icon={settlementIcon}
                >
                  <Popup>
                    <strong>{item.name}</strong>
                    <div>Target households: {item.households}</div>
                  </Popup>
                </Marker>
              ))}
            </>
          </Overlay>

          <Overlay checked name="Proposed Power Site">
            <>
              {gis.power_site && (
                <Marker
                  position={[gis.power_site.latitude, gis.power_site.longitude]}
                  icon={powerSiteIcon}
                >
                  <Popup>
                    <strong>{gis.power_site.name}</strong>
                  </Popup>
                </Marker>
              )}
            </>
          </Overlay>

          <Overlay checked name="MV Network">
            <>
              {(gis.mv_lines || []).map((line, index) => (
                <Polyline
                  key={`mv-${index}`}
                  positions={line}
                  pathOptions={{
                    color: "#2086ed",
                    weight: 4,
                  }}
                />
              ))}
            </>
          </Overlay>

          <Overlay checked name="LV Network">
            <>
              {(gis.lv_lines || []).map((line, index) => (
                <Polyline
                  key={`lv-${index}`}
                  positions={line}
                  pathOptions={{
                    color: "#16d2db",
                    weight: 3,
                  }}
                />
              ))}
            </>
          </Overlay>
        </LayersControl>
      </MapContainer>

      <div className="rea-planning-dashboard__map-style">
        <button
          type="button"
          className={mapStyle === "satellite" ? "active" : ""}
          onClick={() => setMapStyle("satellite")}
        >
          Satellite
        </button>

        <button
          type="button"
          className={mapStyle === "street" ? "active" : ""}
          onClick={() => setMapStyle("street")}
        >
          Street
        </button>
      </div>

      <div className="rea-planning-dashboard__map-legend">
        <strong>Map Legend</strong>

        <div>
          <span className="legend-site" />
          Mini-Grid Site
        </div>

        <div>
          <span className="legend-settlement" />
          Settlement
        </div>

        <div>
          <span className="legend-mv" />
          MV Line
        </div>

        <div>
          <span className="legend-lv" />
          LV Line
        </div>

        <div>
          <span className="legend-boundary" />
          Project Boundary
        </div>
      </div>
    </div>
  );
}
