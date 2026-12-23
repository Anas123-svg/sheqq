"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import { CheckCircle2, ChevronRight, LocateFixed, MapPin, Search, X } from "lucide-react";
import { type Pin, sitePin } from "@/lib/sites";
import type { Site } from "@/lib/store";
import { Card, SiteName, go } from "./ui";

type ReadyMap = { map: LeafletMap; L: typeof import("leaflet") };

function useSiteMap() {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<ReadyMap>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let removed = false;
    let observer: ResizeObserver | undefined;
    let map: LeafletMap | undefined;
    import("leaflet")
      .then((L) => {
        if (removed || !container.current) return;
        map = L.map(container.current, { scrollWheelZoom: false, minZoom: 2, maxZoom: 19 });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
          .on("tileerror", () => setError(true))
          .on("tileload", () => setError(false))
          .addTo(map);
        observer = new ResizeObserver(() => map?.invalidateSize({ animate: false }));
        observer.observe(container.current);
        setReady({ map, L });
      })
      .catch(() => {
        if (!removed) setError(true);
      });
    return () => {
      removed = true;
      observer?.disconnect();
      map?.remove();
    };
  }, []);
  return { container, ready, error };
}

export function MapView({ sites, compact = false }: { sites: Site[]; compact?: boolean }) {
  const { container, ready, error } = useSiteMap();
  const pins = sites.map((s) => [s.id, s.lat, s.lng, s.name].join("|")).join(";");
  useEffect(() => {
    if (!ready) return;
    const { map, L } = ready;
    const markers = L.layerGroup().addTo(map);
    const bounds = L.latLngBounds([]);
    sites.forEach((s) => {
      const pos = sitePin(s);
      if (!pos) return;
      bounds.extend(pos);
      const label = document.createElement("span");
      label.textContent = s.name;
      L.circleMarker(pos, {
        radius: 9,
        weight: 3,
        color: "#fff",
        fillColor: "var(--brand)",
        fillOpacity: 1,
      })
        .bindTooltip(label, { permanent: sites.length < 4, direction: "top" })
        .on("click", () => go("/sites/" + s.id))
        .addTo(markers);
    });
    function fit() {
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: false });
      else map.setView([52, -1], 6);
    }
    fit();
    map.on("resize", fit);
    return () => {
      map.off("resize", fit);
      markers.remove();
    };
  }, [ready, pins]);

  const canvas = (
    <div className="site-map-canvas">
      <div
        className={compact ? "mapview smallmap" : "mapview"}
        ref={container}
        aria-label="Site locations"
      />
      {error && (
        <p className="map-warning" role="status">
          Map tiles unavailable.
        </p>
      )}
    </div>
  );
  if (compact) return canvas;
  return (
    <Card className="site-map">
      {canvas}
      <div className="site-map-list">
        <div className="cardhead">
          <h2>Site locations</h2>
          <small>
            {sites.filter((s) => sitePin(s)).length} of {sites.length} pinned
          </small>
        </div>
        <div className="site-map-rows">
          {sites.map((s) => (
            <button key={s.id} className="needrow" onClick={() => go("/sites/" + s.id)}>
              <SiteName site={s} art />
              {!sitePin(s) && <small>No pin</small>}
              <ChevronRight />
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

export function LocationPicker({
  pin,
  onChange,
  postcode,
}: {
  pin?: Pin;
  onChange: (value?: Pin) => void;
  postcode: string;
}) {
  const { container, ready, error } = useSiteMap();
  const [initial] = useState(pin);
  const [finding, setFinding] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    setFinding(false);
    setMessage("");
    return () => request.current?.abort();
  }, [postcode]);

  const select = useCallback(
    (point?: Pin) => {
      // A late lookup must never overwrite a manual adjustment.
      request.current?.abort();
      setFinding(false);
      setMessage("");
      onChange(point && sitePin(point));
    },
    [onChange],
  );

  // Keep the viewport stable as the pin moves or other form fields change.
  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    map.setView(initial ?? [51.5074, -0.1278], initial ? 17 : 11);
    const drop = (event: import("leaflet").LeafletMouseEvent) => select(event.latlng.wrap());
    const key = (event: import("leaflet").LeafletKeyboardEvent) => {
      const e = event.originalEvent;
      if (e.target === map.getContainer() && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        select(map.getCenter().wrap());
      }
    };
    map.on("click", drop).on("keydown", key);
    return () => {
      map.off("click", drop).off("keydown", key);
    };
  }, [ready, initial, select]);

  useEffect(() => {
    if (!ready || !pin) return;
    const { map, L } = ready;
    const marker = L.marker(pin, {
      title: "Site pin",
      draggable: true,
      autoPan: true,
      keyboard: false,
      icon: L.divIcon({
        className: "project-pin",
        iconSize: [30, 38],
        iconAnchor: [15, 37],
        html: '<svg viewBox="0 0 32 40" aria-hidden="true"><path fill="currentColor" stroke="white" stroke-width="2" d="M16 38S2 24 2 16a14 14 0 1 1 28 0c0 8-14 22-14 22Z"/><circle cx="16" cy="16" r="5" fill="white"/></svg>',
      }),
    }).addTo(map);
    marker.on("dragend", () => select(marker.getLatLng().wrap()));
    return () => {
      marker.remove();
    };
  }, [pin, ready, select]);

  async function locate() {
    const code = postcode.replace(/\s/g, "").toUpperCase();
    if (!ready) return;
    if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(code)) {
      setMessage("Enter a full UK postcode or place a pin on the map.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setFinding(true);
    setMessage("");
    try {
      const response = await fetch("https://api.postcodes.io/postcodes/" + code, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (!response.ok && response.status !== 404) throw new Error("Postcode service unavailable");
      const data = response.ok ? (await response.json()).result : null;
      const point = sitePin({ lat: data?.latitude, lng: data?.longitude });
      if (controller.signal.aborted) return;
      if (!point) {
        setMessage("Postcode not found. Check it or place a pin manually.");
        return;
      }
      ready.map.setView(point, 17, { animate: false });
      onChange(point);
    } catch {
      if (!controller.signal.aborted) setMessage("Lookup unavailable. Place a pin manually.");
    } finally {
      if (!controller.signal.aborted) setFinding(false);
    }
  }

  return (
    <div className="location-picker">
      <div className="between">
        <span>
          Map pin <small>(optional)</small>
        </span>
        <button
          type="button"
          className="link"
          disabled={!ready || !postcode.trim() || finding}
          onClick={locate}
          title="Look up a UK postcode with Postcodes.io"
        >
          <Search /> {finding ? "Locating…" : "Find postcode"}
        </button>
      </div>
      {message && (
        <small className="late" role="alert">
          {message}
        </small>
      )}
      <div className="picker-frame">
        <div
          ref={container}
          className="mapview picker-map"
          role="region"
          aria-label="Site location picker. Pan with arrow keys and press Enter to place the pin at the centre."
        />
        {pin && (
          <button
            type="button"
            className="icon centre-pin"
            aria-label="Show pin"
            title="Show pin"
            onClick={() => ready?.map.setView(pin, Math.max(ready.map.getZoom(), 16))}
          >
            <LocateFixed />
          </button>
        )}
        {error && (
          <p className="map-warning" role="status">
            Map unavailable. You can save without a pin.
          </p>
        )}
      </div>
      <div className="pin-status">
        <small role="status">
          {pin ? (
            <>
              <CheckCircle2 /> Pin placed. Drag to adjust.
            </>
          ) : (
            <>
              <MapPin /> Click or tap the map to place a pin.
            </>
          )}
        </small>
        {pin && (
          <button type="button" className="link" onClick={() => select()}>
            <X />
            Clear pin
          </button>
        )}
      </div>
    </div>
  );
}
