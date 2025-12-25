import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet default icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Custom drone icon
const createDroneIcon = () => {
  return L.divIcon({
    className: "custom-drone-icon",
    html: `
      <div style="
        width: 32px;
        height: 32px;
        background: #3B82F6;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      ">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
};

const MissionMap = ({ mission }) => {
  // Memoize waypoints to prevent unnecessary recalculations
  const waypoints = useMemo(() => {
    // Use mission waypoints if available, otherwise use empty array
    return mission?.waypoints?.length > 0 
      ? mission.waypoints 
      : [];
  }, [mission?.waypoints]);

  // State management
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dronePosition, setDronePosition] = useState(
    waypoints.length > 0 ? waypoints[0] : { lat: 0, lng: 0 }
  );
  const [battery, setBattery] = useState(mission?.droneId?.battery || 100);
  const [isAnimating, setIsAnimating] = useState(false);
  
  const intervalRef = useRef(null);
  const animationFrameRef = useRef(null);
  const mapRef = useRef(null);

  // Calculate progress percentage
  const progressPercentage = useMemo(() => {
    if (waypoints.length === 0) return 0;
    return Math.round(((currentIndex + 1) / waypoints.length) * 100);
  }, [currentIndex, waypoints.length]);

  // Smooth movement between waypoints
  const moveToNextWaypoint = useCallback(() => {
    if (currentIndex >= waypoints.length - 1) {
      // Mission completed
      clearInterval(intervalRef.current);
      setIsAnimating(false);
      return;
    }

    const nextIndex = currentIndex + 1;
    const start = waypoints[currentIndex];
    const end = waypoints[nextIndex];
    
    if (!start || !end) return;

    // Animate movement over 1.5 seconds
    const duration = 1500;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Cubic easing for smooth movement
      const easeProgress = progress < 0.5 
        ? 4 * progress * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      
      // Calculate current position
      const currentPosition = {
        lat: start.lat + (end.lat - start.lat) * easeProgress,
        lng: start.lng + (end.lng - start.lng) * easeProgress,
      };
      
      setDronePosition(currentPosition);
      
      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        // Animation complete, update to next waypoint
        setCurrentIndex(nextIndex);
        setDronePosition(end);
        setIsAnimating(false);
      }
    };
    
    setIsAnimating(true);
    animationFrameRef.current = requestAnimationFrame(animate);
  }, [currentIndex, waypoints]);

  // Start/stop mission based on status
  useEffect(() => {
    if (mission?.status !== "IN_PROGRESS" || waypoints.length === 0) {
      clearInterval(intervalRef.current);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      setIsAnimating(false);
      return;
    }

    // Only start movement if not already animating
    if (!isAnimating) {
      intervalRef.current = setInterval(() => {
        moveToNextWaypoint();
      }, 2000); // Move to next waypoint every 2 seconds
    }

    return () => {
      clearInterval(intervalRef.current);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [mission?.status, waypoints.length, isAnimating, moveToNextWaypoint]);

  // Battery drain logic
  useEffect(() => {
    if (mission?.status !== "IN_PROGRESS" || waypoints.length === 0) {
      return;
    }

    // Calculate battery drain per waypoint (proportional to distance)
    const drainPerWaypoint = mission?.droneId?.battery 
      ? Math.max(1, Math.floor(mission.droneId.battery / waypoints.length))
      : 5; // Default fallback

    // Update battery based on progress
    const newBattery = Math.max(
      0,
      (mission?.droneId?.battery || 100) - (drainPerWaypoint * currentIndex)
    );
    
    setBattery(newBattery);
  }, [currentIndex, mission?.status, mission?.droneId?.battery, waypoints.length]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(intervalRef.current);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  // Calculate completed path for visualization
  const completedPath = useMemo(() => {
    if (waypoints.length === 0) return [];
    return waypoints.slice(0, currentIndex + 1);
  }, [waypoints, currentIndex]);

  // Handle map center when drone moves
  useEffect(() => {
    if (mapRef.current && mission?.status === "IN_PROGRESS") {
      const map = mapRef.current;
      map.setView([dronePosition.lat, dronePosition.lng], map.getZoom());
    }
  }, [dronePosition, mission?.status]);

  // Don't render map if no waypoints
  if (waypoints.length === 0) {
    return (
      <div style={{ 
        height: "400px", 
        display: "flex", 
        alignItems: "center", 
        justifyContent: "center",
        background: "#F8FAFC",
        borderRadius: "8px",
        border: "1px solid #E5E7EB"
      }}>
        <p>No mission waypoints available</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Mission Info Bar */}
      <div style={{
        padding: "12px 16px",
        background: mission?.status === "IN_PROGRESS" ? "#F0F9FF" : 
                   mission?.status === "COMPLETED" ? "#F0FDF4" :
                   mission?.status === "ABORTED" ? "#FEF2F2" : "#F8FAFC",
        borderRadius: "8px",
        border: "1px solid #E5E7EB",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "16px"
      }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={{ fontWeight: "600", fontSize: "14px", color: "#64748B" }}>
            Mission #{mission?.id || "N/A"}
          </span>
          <span style={{ 
            fontSize: "16px", 
            fontWeight: "600",
            color: mission?.status === "IN_PROGRESS" ? "#0EA5E9" :
                   mission?.status === "COMPLETED" ? "#10B981" :
                   mission?.status === "ABORTED" ? "#EF4444" : "#6B7280"
          }}>
            {mission?.status || "UNKNOWN"}
          </span>
        </div>
        
        <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "#64748B" }}>Progress</span>
            <span style={{ fontSize: "18px", fontWeight: "600" }}>{progressPercentage}%</span>
          </div>
          
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "#64748B" }}>Battery</span>
            <span style={{ 
              fontSize: "18px", 
              fontWeight: "600",
              color: battery > 30 ? "#10B981" : battery > 10 ? "#F59E0B" : "#EF4444"
            }}>
              {battery}%
            </span>
          </div>
          
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "#64748B" }}>Waypoints</span>
            <span style={{ fontSize: "18px", fontWeight: "600" }}>
              {currentIndex + 1}/{waypoints.length}
            </span>
          </div>
        </div>
      </div>

      {/* Map Container */}
      <div style={{ display: "flex", gap: "16px", height: "400px" }}>
        {/* Map */}
        <MapContainer
          center={waypoints[0]}
          zoom={17}
          style={{ height: "100%", width: "70%", borderRadius: "8px" }}
          ref={mapRef}
          whenCreated={(map) => {
            mapRef.current = map;
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Full Mission Path */}
          <Polyline 
            positions={waypoints} 
            color="#94A3B8" 
            weight={3}
            opacity={0.6}
          />

          {/* Completed Path */}
          <Polyline 
            positions={completedPath} 
            color="#10B981" 
            weight={4}
            opacity={0.8}
          />

          {/* Waypoint Markers */}
          {waypoints.map((point, index) => (
            <Marker
              key={index}
              position={point}
              icon={L.divIcon({
                className: 'waypoint-marker',
                html: `
                  <div style="
                    width: 20px;
                    height: 20px;
                    background: ${index <= currentIndex ? '#10B981' : '#94A3B8'};
                    border-radius: 50%;
                    border: 2px solid white;
                    box-shadow: 0 1px 4px rgba(0,0,0,0.2);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-weight: bold;
                    font-size: 10px;
                  ">
                    ${index + 1}
                  </div>
                `,
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              })}
            >
              <Popup>
                Waypoint {index + 1}<br />
                Lat: {point.lat.toFixed(5)}<br />
                Lng: {point.lng.toFixed(5)}
              </Popup>
            </Marker>
          ))}

          {/* Drone Marker */}
          <Marker 
            position={dronePosition} 
            icon={createDroneIcon()}
          >
            <Popup>
              <div style={{ textAlign: "center" }}>
                <strong>Drone Position</strong><br />
                Status: {mission?.status}<br />
                Battery: {battery}%<br />
                Lat: {dronePosition.lat.toFixed(5)}<br />
                Lng: {dronePosition.lng.toFixed(5)}<br />
                Waypoint: {currentIndex + 1}/{waypoints.length}
              </div>
            </Popup>
          </Marker>
        </MapContainer>

        {/* Info Panel */}
        <div
          style={{
            width: "30%",
            padding: "16px",
            borderRadius: "8px",
            background: "#F8FAFC",
            border: "1px solid #E5E7EB",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            overflowY: "auto"
          }}
        >
          <h3 style={{ margin: "0 0 8px 0", fontSize: "18px", color: "#1F2937" }}>
            Mission Details
          </h3>
          
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div>
              <strong style={{ fontSize: "12px", color: "#64748B" }}>Current Position</strong>
              <p style={{ margin: "4px 0", fontSize: "14px" }}>
                {dronePosition.lat.toFixed(6)}, {dronePosition.lng.toFixed(6)}
              </p>
            </div>
            
            <div>
              <strong style={{ fontSize: "12px", color: "#64748B" }}>Current Waypoint</strong>
              <p style={{ margin: "4px 0", fontSize: "14px" }}>
                {currentIndex + 1} of {waypoints.length}
              </p>
            </div>
            
            <div>
              <strong style={{ fontSize: "12px", color: "#64748B" }}>Drone Status</strong>
              <p style={{ 
                margin: "4px 0", 
                fontSize: "14px",
                color: isAnimating ? "#0EA5E9" : "#6B7280"
              }}>
                {isAnimating ? "Moving to next waypoint..." : "Stationary"}
              </p>
            </div>
            
            <div>
              <strong style={{ fontSize: "12px", color: "#64748B" }}>Remaining Distance</strong>
              <p style={{ margin: "4px 0", fontSize: "14px" }}>
                {waypoints.length - currentIndex - 1} waypoints remaining
              </p>
            </div>
          </div>
          
          <div style={{ 
            marginTop: "auto", 
            paddingTop: "16px", 
            borderTop: "1px solid #E5E7EB" 
          }}>
            <strong style={{ fontSize: "12px", color: "#64748B" }}>Mission Controls</strong>
            <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
              <button
                disabled={mission?.status !== "IN_PROGRESS"}
                style={{
                  padding: "8px 12px",
                  background: mission?.status === "IN_PROGRESS" ? "#3B82F6" : "#94A3B8",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: mission?.status === "IN_PROGRESS" ? "pointer" : "not-allowed",
                  fontSize: "14px",
                  flex: 1
                }}
                onClick={() => {
                  if (mission?.status === "IN_PROGRESS" && currentIndex < waypoints.length - 1) {
                    moveToNextWaypoint();
                  }
                }}
              >
                Skip to Next
              </button>
              <button
                style={{
                  padding: "8px 12px",
                  background: "#F8FAFC",
                  color: "#64748B",
                  border: "1px solid #E5E7EB",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "14px",
                  flex: 1
                }}
                onClick={() => window.location.reload()}
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MissionMap;