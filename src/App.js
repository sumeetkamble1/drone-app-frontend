import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MissionMap from './components/MissionMap';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Add these icons (you can use an icon library like react-icons or include SVG)
const BatteryIcon = ({ level }) => (
  <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
    <rect x="0.5" y="0.5" width="20" height="11" rx="2" stroke="#666" strokeWidth="1"/>
    <rect x="21" y="3.5" width="2" height="5" rx="1" fill="#666"/>
    <rect x="1" y="1" width={`${level * 0.2}`} height="10" rx="1.5" fill={level > 30 ? '#10B981' : level > 15 ? '#F59E0B' : '#EF4444'}/>
  </svg>
);

const DroneIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
    <path d="M12 2L15 6H9L12 2Z" fill="#3B82F6"/>
    <path d="M18 9L22 12L18 15V9Z" fill="#3B82F6"/>
    <path d="M6 9V15L2 12L6 9Z" fill="#3B82F6"/>
    <path d="M9 18L12 22L15 18H9Z" fill="#3B82F6"/>
    <circle cx="12" cy="12" r="2" fill="#3B82F6"/>
  </svg>
);

const MissionIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
    <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" stroke="#8B5CF6" strokeWidth="2"/>
    <path d="M12 22V12" stroke="#8B5CF6" strokeWidth="2"/>
  </svg>
);

// Add a Map Icon for the new tab
const MapIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 4L3 7v13l6-3 6 3 6-3V7l-6-3-6 3z"/>
    <path d="M9 4v16"/>
    <path d="M15 4v16"/>
  </svg>
);

// Helper function to generate waypoints from location
const generateWaypointsFromLocation = (location, flightPattern = 'grid', altitude = 100) => {
  let centerLat, centerLng;
  
  // Default to central park coordinates if no location provided
  if (!location) {
    centerLat = 40.785091;
    centerLng = -73.968285;
  } else {
    // Try to parse coordinates from location string
    const coordMatch = location.match(/(-?\d+\.\d+)/g);
    if (coordMatch && coordMatch.length >= 2) {
      centerLat = parseFloat(coordMatch[0]);
      centerLng = parseFloat(coordMatch[1]);
    } else {
      // If location is a place name, use coordinates for common locations
      const locationMap = {
        'new york': [40.7128, -74.0060],
        'london': [51.5074, -0.1278],
        'tokyo': [35.6762, 139.6503],
        'paris': [48.8566, 2.3522],
        'sydney': [-33.8688, 151.2093],
        'los angeles': [34.0522, -118.2437],
        'chicago': [41.8781, -87.6298],
        'miami': [25.7617, -80.1918],
      };
      
      const lowerLocation = location.toLowerCase();
      const foundCoords = Object.entries(locationMap).find(([key]) => 
        lowerLocation.includes(key)
      );
      
      if (foundCoords) {
        [centerLat, centerLng] = foundCoords[1];
      } else {
        // Fallback to central park
        centerLat = 40.785091;
        centerLng = -73.968285;
      }
    }
  }
  
  // Adjust waypoint spacing based on altitude
  const spacing = altitude / 10000; // Higher altitude = wider spacing
  
  let waypoints = [];
  
  // Generate waypoints based on flight pattern
  switch (flightPattern.toLowerCase()) {
    case 'grid':
      // 3x3 grid pattern
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          waypoints.push({
            lat: centerLat + (i * spacing * 2),
            lng: centerLng + (j * spacing * 2)
          });
        }
      }
      break;
      
    case 'crosshatch':
      // Cross pattern
      waypoints = [
        { lat: centerLat - spacing * 2, lng: centerLng },
        { lat: centerLat, lng: centerLng - spacing * 2 },
        { lat: centerLat + spacing * 2, lng: centerLng },
        { lat: centerLat, lng: centerLng + spacing * 2 },
        { lat: centerLat - spacing, lng: centerLng - spacing },
        { lat: centerLat + spacing, lng: centerLng - spacing },
        { lat: centerLat + spacing, lng: centerLng + spacing },
        { lat: centerLat - spacing, lng: centerLng + spacing },
      ];
      break;
      
    case 'perimeter':
      // Perimeter square
      waypoints = [
        { lat: centerLat - spacing * 2, lng: centerLng - spacing * 2 },
        { lat: centerLat - spacing * 2, lng: centerLng + spacing * 2 },
        { lat: centerLat + spacing * 2, lng: centerLng + spacing * 2 },
        { lat: centerLat + spacing * 2, lng: centerLng - spacing * 2 },
        { lat: centerLat - spacing * 2, lng: centerLng - spacing * 2 }, // Close the loop
      ];
      break;
      
    case 'spiral':
      // Spiral pattern
      const spiralPoints = 8;
      for (let i = 0; i < spiralPoints; i++) {
        const angle = (i / spiralPoints) * Math.PI * 2;
        const radius = spacing * (i + 1);
        waypoints.push({
          lat: centerLat + Math.cos(angle) * radius,
          lng: centerLng + Math.sin(angle) * radius
        });
      }
      break;
      
    default:
      // Default to simple survey pattern
      waypoints = [
        { lat: centerLat, lng: centerLng },
        { lat: centerLat + spacing, lng: centerLng },
        { lat: centerLat + spacing, lng: centerLng + spacing },
        { lat: centerLat, lng: centerLng + spacing },
        { lat: centerLat - spacing, lng: centerLng + spacing },
        { lat: centerLat - spacing, lng: centerLng },
        { lat: centerLat - spacing, lng: centerLng - spacing },
        { lat: centerLat, lng: centerLng - spacing },
        { lat: centerLat + spacing, lng: centerLng - spacing },
        { lat: centerLat + spacing * 2, lng: centerLng - spacing },
      ];
  }
  
  // Ensure all waypoints have proper precision
  return waypoints.map(wp => ({
    lat: parseFloat(wp.lat.toFixed(6)),
    lng: parseFloat(wp.lng.toFixed(6))
  }));
};

// Helper to enhance mission data with waypoints
const enhanceMissionWithWaypoints = (mission) => {
  if (!mission) return mission;
  
  // If mission already has waypoints, use them
  if (mission.waypoints && mission.waypoints.length > 0) {
    return mission;
  }
  
  // Generate waypoints based on mission parameters
  const waypoints = generateWaypointsFromLocation(
    mission.location,
    mission.flightPattern,
    mission.altitude
  );
  
  return {
    ...mission,
    waypoints,
    // Add drone battery if missing
    droneId: {
      ...mission.droneId,
      battery: mission.droneId?.battery || 85
    }
  };
};

function App() {
  const [activeTab, setActiveTab] = useState('drones');
  const [drones, setDrones] = useState([]);
  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedMissionId, setExpandedMissionId] = useState(null);

  // Form states
  const [droneForm, setDroneForm] = useState({ name: '', battery: 100 });
  const [missionForm, setMissionForm] = useState({
    name: '',
    location: '',
    flightPattern: 'grid',
    altitude: 100,
    droneId: ''
  });

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [dronesRes, missionsRes, statsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/drones`),
        axios.get(`${API_BASE_URL}/missions`),
        axios.get(`${API_BASE_URL}/stats`)
      ]);
      
      setDrones(dronesRes.data);
      setMissions(missionsRes.data);
      setLoading(false);
      
      // Log for debugging
      console.log('Missions from API:', missionsRes.data);
      missionsRes.data.forEach((mission, index) => {
        console.log(`Mission ${index}:`, {
          name: mission.name,
          location: mission.location,
          hasWaypoints: !!mission.waypoints,
          waypointCount: mission.waypoints?.length || 0
        });
      });
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  const handleAddDrone = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE_URL}/drones`, droneForm);
      setDroneForm({ name: '', battery: 100 });
      fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add drone');
    }
  };

  const handleCreateMission = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE_URL}/missions`, missionForm);
      setMissionForm({
        name: '',
        location: '',
        flightPattern: 'grid',
        altitude: 100,
        droneId: ''
      });
      fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to create mission');
    }
  };

  const handleStartMission = async (missionId) => {
    try {
      await axios.post(`${API_BASE_URL}/missions/${missionId}/start`);
      fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to start mission');
    }
  };

  const handleAbortMission = async (missionId) => {
    try {
      await axios.post(`${API_BASE_URL}/missions/${missionId}/abort`);
      fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to abort mission');
    }
  };

  const toggleMissionExpansion = (missionId) => {
    setExpandedMissionId(expandedMissionId === missionId ? null : missionId);
  };

  const availableDrones = drones.filter(d => d.status === 'AVAILABLE');

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <div className="loading-text">Loading Drone System...</div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="logo-section">
            <div className="logo">
              <DroneIcon />
              <h1>Drone Survey Management</h1>
            </div>
            <p className="subtitle">Real-time drone fleet and mission control</p>
          </div>
          
          <div className="stats-cards">
            <div className="stat-card">
              <div className="stat-icon">✈️</div>
              <div className="stat-info">
                <div className="stat-value">{drones.filter(d => d.status === 'AVAILABLE').length}/{drones.length}</div>
                <div className="stat-label">Drones Available</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">✅</div>
              <div className="stat-info">
                <div className="stat-value">{missions.filter(m => m.status === 'COMPLETED').length}/{missions.length}</div>
                <div className="stat-label">Missions Completed</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">⚡</div>
              <div className="stat-info">
                <div className="stat-value">
                  {drones.length > 0 
                    ? Math.round(drones.reduce((acc, drone) => acc + drone.battery, 0) / drones.length)
                    : 0}%
                </div>
                <div className="stat-label">Avg. Battery</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav className="tabs">
        <div className="tabs-container">
          <button
            className={`tab ${activeTab === 'drones' ? 'active' : ''}`}
            onClick={() => setActiveTab('drones')}
          >
            <DroneIcon />
            <span>Drone Fleet</span>
          </button>
          <button
            className={`tab ${activeTab === 'addDrone' ? 'active' : ''}`}
            onClick={() => setActiveTab('addDrone')}
          >
            <span>+</span>
            <span>Add Drone</span>
          </button>
          <button
            className={`tab ${activeTab === 'createMission' ? 'active' : ''}`}
            onClick={() => setActiveTab('createMission')}
          >
            <MissionIcon />
            <span>Create Mission</span>
          </button>
          <button
            className={`tab ${activeTab === 'missions' ? 'active' : ''}`}
            onClick={() => setActiveTab('missions')}
          >
            <span>📋</span>
            <span>Mission List</span>
          </button>
          <button
            className={`tab ${activeTab === 'missionMaps' ? 'active' : ''}`}
            onClick={() => setActiveTab('missionMaps')}
          >
            <MapIcon />
            <span>Mission Maps</span>
          </button>
        </div>
      </nav>

      <main className="main-content">
        {activeTab === 'drones' && (
          <div className="card">
            <div className="card-header">
              <h2>Drone Fleet Overview</h2>
              <span className="badge">{drones.length} drones</span>
            </div>
            <div className="drone-grid">
              {drones.map(drone => (
                <div key={drone._id} className={`drone-card ${drone.status.toLowerCase()}`}>
                  <div className="drone-card-header">
                    <h3>
                      <DroneIcon />
                      {drone.name}
                    </h3>
                    <span className={`status-badge ${drone.status.toLowerCase()}`}>
                      {drone.status.replace('_', ' ')}
                    </span>
                  </div>
                  
                  <div className="drone-card-body">
                    <div className="battery-info">
                      <div className="battery-header">
                        <BatteryIcon level={drone.battery} />
                        <span>Battery</span>
                      </div>
                      <div className="battery-meter">
                        <div className="battery-bar">
                          <div 
                            className="battery-fill"
                            style={{ width: `${drone.battery}%` }}
                          ></div>
                        </div>
                        <span className="battery-percent">{drone.battery}%</span>
                      </div>
                    </div>
                    
                    <div className="drone-stats">
                      <div className="stat-item">
                        <span className="stat-label">Status</span>
                        <span className="stat-value">{drone.status}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">ID</span>
                        <span className="stat-value drone-id">{drone._id.slice(-6)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'addDrone' && (
          <div className="card">
            <div className="card-header">
              <h2>Add New Drone</h2>
              <p>Register a new drone to your fleet</p>
            </div>
            <form onSubmit={handleAddDrone} className="form">
              <div className="form-group">
                <label className="form-label">
                  <span className="label-text">Drone Name</span>
                  <input
                    type="text"
                    value={droneForm.name}
                    onChange={(e) => setDroneForm({...droneForm, name: e.target.value})}
                    required
                    placeholder="Enter drone name"
                    className="form-input"
                  />
                </label>
              </div>
              
              <div className="form-group">
                <label className="form-label">
                  <span className="label-text">Battery Level: {droneForm.battery}%</span>
                  <div className="slider-container">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={droneForm.battery}
                      onChange={(e) => setDroneForm({...droneForm, battery: e.target.value})}
                      className="slider"
                    />
                    <div className="slider-labels">
                      <span>0%</span>
                      <span>50%</span>
                      <span>100%</span>
                    </div>
                  </div>
                </label>
              </div>
              
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  <span>✈️</span>
                  Add to Fleet
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'createMission' && (
          <div className="card">
            <div className="card-header">
              <h2>Create New Mission</h2>
              <p>Plan and execute a new survey mission</p>
            </div>
            <form onSubmit={handleCreateMission} className="form">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">
                    <span className="label-text">Mission Name</span>
                    <input
                      type="text"
                      value={missionForm.name}
                      onChange={(e) => setMissionForm({...missionForm, name: e.target.value})}
                      required
                      placeholder="Enter mission name"
                      className="form-input"
                    />
                  </label>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <span className="label-text">Location</span>
                    <input
                      type="text"
                      value={missionForm.location}
                      onChange={(e) => setMissionForm({...missionForm, location: e.target.value})}
                      required
                      placeholder="Enter location coordinates or name"
                      className="form-input"
                    />
                  </label>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <span className="label-text">Flight Pattern</span>
                    <select
                      value={missionForm.flightPattern}
                      onChange={(e) => setMissionForm({...missionForm, flightPattern: e.target.value})}
                      className="form-select"
                    >
                      <option value="grid">Grid Pattern</option>
                      <option value="crosshatch">Crosshatch Pattern</option>
                      <option value="perimeter">Perimeter Scan</option>
                      <option value="spiral">Spiral Pattern</option>
                    </select>
                  </label>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <span className="label-text">Altitude: {missionForm.altitude}m</span>
                    <div className="slider-container">
                      <input
                        type="range"
                        min="10"
                        max="500"
                        value={missionForm.altitude}
                        onChange={(e) => setMissionForm({...missionForm, altitude: e.target.value})}
                        className="slider"
                      />
                      <div className="slider-labels">
                        <span>10m</span>
                        <span>250m</span>
                        <span>500m</span>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
              
              <div className="form-group">
                <label className="form-label">
                  <span className="label-text">Assign Drone</span>
                  <div className="drone-select">
                    <select
                      value={missionForm.droneId}
                      onChange={(e) => setMissionForm({...missionForm, droneId: e.target.value})}
                      required
                      className="form-select"
                    >
                      <option value="">Select a drone</option>
                      {availableDrones.map(drone => (
                        <option key={drone._id} value={drone._id}>
                          {drone.name} - {drone.battery}% battery
                        </option>
                      ))}
                    </select>
                    {availableDrones.length === 0 && (
                      <div className="warning-message">
                        ⚠️ No drones available. Please add a drone first.
                      </div>
                    )}
                  </div>
                </label>
              </div>
              
              <div className="form-actions">
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={availableDrones.length === 0}
                >
                  <span>🚀</span>
                  Launch Mission
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'missions' && (
          <div className="card">
            <div className="card-header">
              <h2>Mission List</h2>
              <div className="mission-filters">
                <span className="filter active">All ({missions.length})</span>
                <span className="filter">Active ({missions.filter(m => m.status === 'IN_PROGRESS').length})</span>
                <span className="filter">Pending ({missions.filter(m => m.status === 'CREATED').length})</span>
                <span className="filter">Completed ({missions.filter(m => m.status === 'COMPLETED').length})</span>
              </div>
            </div>
            
            <div className="missions-list">
              {missions.map(mission => {
                // Enhance mission with generated waypoints
                const enhancedMission = enhanceMissionWithWaypoints(mission);
                
                return (
                  <div key={mission._id} className={`mission-card ${mission.status.toLowerCase()}`}>
                    <div className="mission-card-header">
                      <div className="mission-title">
                        <h3>{mission.name}</h3>
                        <span className="mission-location">📍 {mission.location}</span>
                      </div>
                      <div className={`mission-status ${mission.status.toLowerCase()}`}>
                        <div className="status-dot"></div>
                        {mission.status.replace('_', ' ')}
                      </div>
                    </div>
                    
                    <div className="mission-card-body">
                      <div className="mission-details">
                        <div className="detail-item">
                          <span className="detail-label">Waypoints</span>
                          <span className="detail-value">
                            {enhancedMission.waypoints?.length || 0} points
                          </span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Flight Pattern</span>
                          <span className="detail-value">{mission.flightPattern}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Altitude</span>
                          <span className="detail-value">{mission.altitude}m</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Assigned Drone</span>
                          <span className="detail-value drone-name">
                            <DroneIcon /> {mission.droneId?.name || 'Unassigned'}
                          </span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Created</span>
                          <span className="detail-value">
                            {new Date(mission.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      
                      {mission.status === 'IN_PROGRESS' && (
                        <div className="progress-container">
                          <div className="progress-header">
                            <span>Mission Progress</span>
                            <span>{mission.progress || 0}%</span>
                          </div>
                          <div className="progress-bar">
                            <div 
                              className="progress-fill"
                              style={{ width: `${mission.progress || 0}%` }}
                            ></div>
                          </div>
                        </div>
                      )}
                      
                      {mission.status === 'COMPLETED' && mission.completedAt && (
                        <div className="mission-completed">
                          <span>✅ Completed: {new Date(mission.completedAt).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="mission-card-actions">
                      {/* View Map button - now with enhanced mission data */}
                      {(mission.status === 'IN_PROGRESS' || mission.status === 'COMPLETED') && (
                        <button
                          className="btn btn-secondary"
                          onClick={() => toggleMissionExpansion(mission._id)}
                        >
                          <MapIcon />
                          {expandedMissionId === mission._id ? 'Hide Map' : 'View Map'}
                        </button>
                      )}
                      
                      {mission.status === 'CREATED' && (
                        <button
                          className="btn btn-success"
                          onClick={() => handleStartMission(mission._id)}
                        >
                          🚀 Start Mission
                        </button>
                      )}
                      {mission.status === 'IN_PROGRESS' && (
                        <button
                          className="btn btn-danger"
                          onClick={() => handleAbortMission(mission._id)}
                        >
                          ⚠️ Abort Mission
                        </button>
                      )}
                      {(mission.status === 'COMPLETED' || mission.status === 'ABORTED') && (
                        <button className="btn btn-secondary">
                          📊 View Report
                        </button>
                      )}
                    </div>
                    
                    {/* Mission Map - Expanded Section */}
                    {expandedMissionId === mission._id && (
                      <div className="mission-map-expanded">
                        <MissionMap mission={enhancedMission} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'missionMaps' && (
          <div className="card">
            <div className="card-header">
              <h2>Mission Maps Overview</h2>
              <p>Real-time visualization of active missions</p>
            </div>
            
            <div className="mission-maps-container">
              {missions.filter(m => m.status === 'IN_PROGRESS').length === 0 ? (
                <div className="no-active-missions">
                  <div className="no-missions-icon">🗺️</div>
                  <h3>No Active Missions</h3>
                  <p>Start a mission to see real-time drone movement on the map</p>
                  <button 
                    className="btn btn-primary"
                    onClick={() => setActiveTab('createMission')}
                  >
                    Create New Mission
                  </button>
                </div>
              ) : (
                <>
                  <div className="active-missions-header">
                    <h3>Active Missions ({missions.filter(m => m.status === 'IN_PROGRESS').length})</h3>
                  </div>
                  
                  <div className="active-missions-grid">
                    {missions
                      .filter(mission => mission.status === 'IN_PROGRESS')
                      .map(mission => {
                        const enhancedMission = enhanceMissionWithWaypoints(mission);
                        return (
                          <div key={mission._id} className="active-mission-card">
                            <div className="active-mission-header">
                              <h4>{mission.name}</h4>
                              <span className="active-badge">Live</span>
                            </div>
                            <div className="mission-map-wrapper">
                              <MissionMap mission={enhancedMission} />
                            </div>
                            <div className="active-mission-info">
                              <div className="info-row">
                                <span>Waypoints:</span>
                                <span className="info-value">{enhancedMission.waypoints?.length || 0}</span>
                              </div>
                              <div className="info-row">
                                <span>Pattern:</span>
                                <span className="info-value">{mission.flightPattern}</span>
                              </div>
                              <div className="info-row">
                                <span>Battery:</span>
                                <span className="info-value battery">
                                  {mission.droneId?.battery || 85}%
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    }
                  </div>
                </>
              )}
              
              {/* Completed Missions Section */}
              {missions.filter(m => m.status === 'COMPLETED').length > 0 && (
                <div className="completed-missions-section">
                  <div className="section-header">
                    <h3>Recent Completed Missions</h3>
                  </div>
                  <div className="completed-missions-list">
                    {missions
                      .filter(mission => mission.status === 'COMPLETED')
                      .slice(0, 3)
                      .map(mission => {
                        const enhancedMission = enhanceMissionWithWaypoints(mission);
                        return (
                          <div key={mission._id} className="completed-mission-item">
                            <div className="completed-mission-info">
                              <h4>{mission.name}</h4>
                              <p>Completed: {new Date(mission.completedAt).toLocaleDateString()}</p>
                              <p>Waypoints: {enhancedMission.waypoints?.length || 0}</p>
                              <button
                                className="btn btn-outline"
                                onClick={() => {
                                  setActiveTab('missions');
                                  setExpandedMissionId(mission._id);
                                }}
                              >
                                <MapIcon />
                                View Mission Path
                              </button>
                            </div>
                          </div>
                        );
                      })
                    }
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="footer">
        <div className="footer-content">
          <p>Drone Survey Management System v1.0</p>
          <p className="last-update">
            Last updated: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;