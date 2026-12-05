(() => {
  "use strict";

  const STORAGE_KEY_API = "roadguardai_api_base_v2";
  const STORAGE_KEY_EMERGENCY_CONTACT = "roadguardai_emergency_contact_v1";
  const DEFAULT_BACKEND_URL = "http://127.0.0.1:5000";

  const PAGE_META = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Live overview of RoadGuardAI predictions, severity distribution, and API health"
    },
    predict: {
      title: "Accident Severity Prediction",
      subtitle: "14-feature Random Forest severity assessment with location & timezone consistency checks"
    },
    history: {
      title: "Prediction History",
      subtitle: "Search, filter, and inspect saved predictions stored in MySQL"
    },
    "police-dashboard": {
      title: "Police Dashboard",
      subtitle: "Stakeholder overview of recorded severity predictions and reserved analytics modules"
    },
    emergency: {
      title: "Emergency Assistance",
      subtitle: "Informational reference panel and local emergency contact storage"
    },
    "hotspot-map": {
      title: "Accident Hotspot Map",
      subtitle: "Interactive US accident hotspot clusters from GET /hotspots"
    },
    about: {
      title: "About RoadGuardAI",
      subtitle: "Platform architecture, live model metrics, and 14-feature schema"
    }
  };

  // All 49 contiguous US states + DC from US_Accidents dataset, with valid US/* timezones & approximate bounds [minLat, maxLat, minLng, maxLng]
  const STATE_GEO_DATA = {
    AL: { name: "Alabama", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 33.5186, lng: -86.8104, bounds: [30.1, 35.1, -88.6, -84.8] },
    AR: { name: "Arkansas", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 34.7465, lng: -92.2896, bounds: [32.9, 36.6, -94.7, -89.6] },
    AZ: { name: "Arizona", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain"], lat: 33.4484, lng: -112.074, bounds: [31.2, 37.1, -114.9, -108.9] },
    CA: { name: "California", defaultTz: "US/Pacific", allowedTzs: ["US/Pacific"], lat: 34.052235, lng: -118.243683, bounds: [32.4, 42.1, -124.6, -114.0] },
    CO: { name: "Colorado", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain"], lat: 39.7392, lng: -104.9903, bounds: [36.9, 41.1, -109.2, -101.9] },
    CT: { name: "Connecticut", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 41.7658, lng: -72.6734, bounds: [40.9, 42.1, -73.8, -71.7] },
    DC: { name: "District of Columbia", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 38.9072, lng: -77.0369, bounds: [38.75, 39.05, -77.2, -76.85] },
    DE: { name: "Delaware", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 39.7391, lng: -75.5398, bounds: [38.4, 39.9, -75.9, -74.9] },
    FL: { name: "Florida", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern", "US/Central"], lat: 25.761681, lng: -80.191788, bounds: [24.4, 31.1, -87.7, -79.9] },
    GA: { name: "Georgia", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 33.749, lng: -84.388, bounds: [30.3, 35.1, -85.7, -80.7] },
    IA: { name: "Iowa", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 41.5868, lng: -93.625, bounds: [40.3, 43.6, -96.7, -90.0] },
    ID: { name: "Idaho", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain", "US/Pacific"], lat: 43.615, lng: -116.2023, bounds: [41.9, 49.1, -117.3, -110.9] },
    IL: { name: "Illinois", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 41.878113, lng: -87.629799, bounds: [36.9, 42.6, -91.6, -87.0] },
    IN: { name: "Indiana", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern", "US/Central"], lat: 39.7684, lng: -86.1581, bounds: [37.7, 41.8, -88.2, -84.7] },
    KS: { name: "Kansas", defaultTz: "US/Central", allowedTzs: ["US/Central", "US/Mountain"], lat: 37.6872, lng: -97.3301, bounds: [36.9, 40.1, -102.1, -94.5] },
    KY: { name: "Kentucky", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern", "US/Central"], lat: 38.2527, lng: -85.7585, bounds: [36.4, 39.2, -89.6, -81.9] },
    LA: { name: "Louisiana", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 29.9511, lng: -90.0715, bounds: [28.8, 33.1, -94.1, -88.7] },
    MA: { name: "Massachusetts", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 42.3601, lng: -71.0589, bounds: [41.2, 42.95, -73.6, -69.8] },
    MD: { name: "Maryland", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 39.2904, lng: -76.6122, bounds: [37.8, 39.8, -79.6, -74.9] },
    ME: { name: "Maine", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 43.6591, lng: -70.2568, bounds: [42.9, 47.5, -71.2, -66.8] },
    MI: { name: "Michigan", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern", "US/Central"], lat: 42.3314, lng: -83.0458, bounds: [41.6, 48.4, -90.5, -82.1] },
    MN: { name: "Minnesota", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 44.9778, lng: -93.265, bounds: [43.4, 49.4, -97.3, -89.4] },
    MO: { name: "Missouri", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 38.627, lng: -90.1994, bounds: [35.9, 40.7, -95.9, -89.0] },
    MS: { name: "Mississippi", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 32.2988, lng: -90.1848, bounds: [30.1, 35.1, -91.7, -88.0] },
    MT: { name: "Montana", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain"], lat: 45.7833, lng: -108.5007, bounds: [44.3, 49.1, -116.2, -104.0] },
    NC: { name: "North Carolina", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 35.2271, lng: -80.8431, bounds: [33.7, 36.7, -84.4, -75.4] },
    ND: { name: "North Dakota", defaultTz: "US/Central", allowedTzs: ["US/Central", "US/Mountain"], lat: 46.8772, lng: -96.7898, bounds: [45.8, 49.1, -104.1, -96.5] },
    NE: { name: "Nebraska", defaultTz: "US/Central", allowedTzs: ["US/Central", "US/Mountain"], lat: 41.2565, lng: -95.9345, bounds: [39.9, 43.1, -104.1, -95.2] },
    NH: { name: "New Hampshire", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 42.9956, lng: -71.4548, bounds: [42.6, 45.4, -72.6, -70.6] },
    NJ: { name: "New Jersey", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 40.7357, lng: -74.1724, bounds: [38.9, 41.45, -75.65, -73.85] },
    NM: { name: "New Mexico", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain"], lat: 35.0844, lng: -106.6504, bounds: [31.2, 37.1, -109.2, -102.9] },
    NV: { name: "Nevada", defaultTz: "US/Pacific", allowedTzs: ["US/Pacific", "US/Mountain"], lat: 36.1699, lng: -115.1398, bounds: [34.9, 42.1, -120.1, -114.0] },
    NY: { name: "New York", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 40.758896, lng: -73.98513, bounds: [40.45, 45.1, -79.9, -71.75] },
    OH: { name: "Ohio", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 39.9612, lng: -82.9988, bounds: [38.3, 42.0, -84.9, -80.4] },
    OK: { name: "Oklahoma", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 35.4676, lng: -97.5164, bounds: [33.5, 37.1, -103.1, -94.4] },
    OR: { name: "Oregon", defaultTz: "US/Pacific", allowedTzs: ["US/Pacific", "US/Mountain"], lat: 45.5152, lng: -122.6784, bounds: [41.9, 46.4, -124.7, -116.4] },
    PA: { name: "Pennsylvania", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 39.9526, lng: -75.1652, bounds: [39.6, 42.35, -80.6, -74.6] },
    RI: { name: "Rhode Island", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 41.824, lng: -71.4128, bounds: [41.1, 42.1, -71.95, -71.05] },
    SC: { name: "South Carolina", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 34.0007, lng: -81.0348, bounds: [32.0, 35.3, -83.4, -78.4] },
    SD: { name: "South Dakota", defaultTz: "US/Central", allowedTzs: ["US/Central", "US/Mountain"], lat: 43.546, lng: -96.7313, bounds: [42.4, 46.0, -104.1, -96.4] },
    TN: { name: "Tennessee", defaultTz: "US/Central", allowedTzs: ["US/Central", "US/Eastern"], lat: 36.1627, lng: -86.7816, bounds: [34.9, 36.8, -90.4, -81.6] },
    TX: { name: "Texas", defaultTz: "US/Central", allowedTzs: ["US/Central", "US/Mountain"], lat: 29.7604, lng: -95.3698, bounds: [25.8, 36.6, -106.7, -93.4] },
    UT: { name: "Utah", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain"], lat: 40.7608, lng: -111.891, bounds: [36.9, 42.1, -114.2, -108.9] },
    VA: { name: "Virginia", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 37.5407, lng: -77.436, bounds: [36.5, 39.55, -83.7, -75.1] },
    VT: { name: "Vermont", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 44.4759, lng: -73.2121, bounds: [42.7, 45.1, -73.5, -71.4] },
    WA: { name: "Washington", defaultTz: "US/Pacific", allowedTzs: ["US/Pacific"], lat: 47.6062, lng: -122.3321, bounds: [45.5, 49.1, -124.9, -116.8] },
    WI: { name: "Wisconsin", defaultTz: "US/Central", allowedTzs: ["US/Central"], lat: 43.0389, lng: -87.9065, bounds: [42.4, 47.2, -93.0, -86.2] },
    WV: { name: "West Virginia", defaultTz: "US/Eastern", allowedTzs: ["US/Eastern"], lat: 38.3498, lng: -81.6326, bounds: [37.1, 40.7, -82.7, -77.7] },
    WY: { name: "Wyoming", defaultTz: "US/Mountain", allowedTzs: ["US/Mountain"], lat: 41.14, lng: -104.8202, bounds: [40.9, 45.1, -111.2, -104.0] }
  };

  // Curated US city presets across all regions for Location Autocomplete
  const US_CITY_PRESETS = [
    { label: "Los Angeles, CA", state: "CA", tz: "US/Pacific", lat: 34.052235, lng: -118.243683 },
    { label: "San Francisco, CA", state: "CA", tz: "US/Pacific", lat: 37.774929, lng: -122.419418 },
    { label: "San Diego, CA", state: "CA", tz: "US/Pacific", lat: 32.715736, lng: -117.161087 },
    { label: "Sacramento, CA", state: "CA", tz: "US/Pacific", lat: 38.581572, lng: -121.4944 },
    { label: "New York, NY", state: "NY", tz: "US/Eastern", lat: 40.758896, lng: -73.98513 },
    { label: "Buffalo, NY", state: "NY", tz: "US/Eastern", lat: 42.886447, lng: -78.878369 },
    { label: "Chicago, IL", state: "IL", tz: "US/Central", lat: 41.878113, lng: -87.629799 },
    { label: "Miami, FL", state: "FL", tz: "US/Eastern", lat: 25.761681, lng: -80.191788 },
    { label: "Orlando, FL", state: "FL", tz: "US/Eastern", lat: 28.538336, lng: -81.379234 },
    { label: "Tampa, FL", state: "FL", tz: "US/Eastern", lat: 27.950575, lng: -82.457178 },
    { label: "Pensacola, FL", state: "FL", tz: "US/Central", lat: 30.421309, lng: -87.216915 },
    { label: "Houston, TX", state: "TX", tz: "US/Central", lat: 29.760427, lng: -95.369803 },
    { label: "Dallas, TX", state: "TX", tz: "US/Central", lat: 32.776664, lng: -96.796988 },
    { label: "Austin, TX", state: "TX", tz: "US/Central", lat: 30.267153, lng: -97.743061 },
    { label: "El Paso, TX", state: "TX", tz: "US/Mountain", lat: 31.761878, lng: -106.485022 },
    { label: "Phoenix, AZ", state: "AZ", tz: "US/Mountain", lat: 33.448377, lng: -112.074037 },
    { label: "Denver, CO", state: "CO", tz: "US/Mountain", lat: 39.739236, lng: -104.990251 },
    { label: "Seattle, WA", state: "WA", tz: "US/Pacific", lat: 47.606209, lng: -122.332071 },
    { label: "Portland, OR", state: "OR", tz: "US/Pacific", lat: 45.515232, lng: -122.678385 },
    { label: "Atlanta, GA", state: "GA", tz: "US/Eastern", lat: 33.748995, lng: -84.387982 },
    { label: "Charlotte, NC", state: "NC", tz: "US/Eastern", lat: 35.227087, lng: -80.843127 },
    { label: "Raleigh, NC", state: "NC", tz: "US/Eastern", lat: 35.77959, lng: -78.638179 },
    { label: "Boston, MA", state: "MA", tz: "US/Eastern", lat: 42.360082, lng: -71.05888 },
    { label: "Philadelphia, PA", state: "PA", tz: "US/Eastern", lat: 39.952584, lng: -75.165222 },
    { label: "Pittsburgh, PA", state: "PA", tz: "US/Eastern", lat: 40.440625, lng: -79.995886 },
    { label: "Detroit, MI", state: "MI", tz: "US/Eastern", lat: 42.331427, lng: -83.045754 },
    { label: "Minneapolis, MN", state: "MN", tz: "US/Central", lat: 44.977753, lng: -93.265011 },
    { label: "Nashville, TN", state: "TN", tz: "US/Central", lat: 36.162664, lng: -86.781602 },
    { label: "Knoxville, TN", state: "TN", tz: "US/Eastern", lat: 35.960638, lng: -83.920739 },
    { label: "New Orleans, LA", state: "LA", tz: "US/Central", lat: 29.951066, lng: -90.071532 },
    { label: "Las Vegas, NV", state: "NV", tz: "US/Pacific", lat: 36.169941, lng: -115.13983 },
    { label: "Salt Lake City, UT", state: "UT", tz: "US/Mountain", lat: 40.760779, lng: -111.891047 },
    { label: "Columbus, OH", state: "OH", tz: "US/Eastern", lat: 39.961176, lng: -82.998794 },
    { label: "Indianapolis, IN", state: "IN", tz: "US/Eastern", lat: 39.768403, lng: -86.158068 },
    { label: "Baltimore, MD", state: "MD", tz: "US/Eastern", lat: 39.290385, lng: -76.612189 },
    { label: "Washington, DC", state: "DC", tz: "US/Eastern", lat: 38.907192, lng: -77.036871 },
    { label: "Richmond, VA", state: "VA", tz: "US/Eastern", lat: 37.540725, lng: -77.436048 },
    { label: "Newark, NJ", state: "NJ", tz: "US/Eastern", lat: 40.735657, lng: -74.172367 },
    { label: "St. Louis, MO", state: "MO", tz: "US/Central", lat: 38.627003, lng: -90.199404 },
    { label: "Kansas City, MO", state: "MO", tz: "US/Central", lat: 39.099727, lng: -94.578567 },
    { label: "Milwaukee, WI", state: "WI", tz: "US/Central", lat: 43.038902, lng: -87.906474 },
    { label: "Oklahoma City, OK", state: "OK", tz: "US/Central", lat: 35.46756, lng: -97.516428 },
    { label: "Albuquerque, NM", state: "NM", tz: "US/Mountain", lat: 35.084386, lng: -106.650422 },
    { label: "Boise, ID", state: "ID", tz: "US/Mountain", lat: 43.615019, lng: -116.202314 },
    { label: "Des Moines, IA", state: "IA", tz: "US/Central", lat: 41.586835, lng: -93.624959 },
    { label: "Omaha, NE", state: "NE", tz: "US/Central", lat: 41.256537, lng: -95.934503 },
    { label: "Wichita, KS", state: "KS", tz: "US/Central", lat: 37.687176, lng: -97.330053 },
    { label: "Louisville, KY", state: "KY", tz: "US/Eastern", lat: 38.252665, lng: -85.758456 },
    { label: "Birmingham, AL", state: "AL", tz: "US/Central", lat: 33.518589, lng: -86.810357 },
    { label: "Columbia, SC", state: "SC", tz: "US/Eastern", lat: 34.00071, lng: -81.034814 },
    { label: "Hartford, CT", state: "CT", tz: "US/Eastern", lat: 41.765804, lng: -72.673372 },
    { label: "Portland, ME", state: "ME", tz: "US/Eastern", lat: 43.6591, lng: -70.2568 },
    { label: "Providence, RI", state: "RI", tz: "US/Eastern", lat: 41.823989, lng: -71.412834 },
    { label: "Charleston, WV", state: "WV", tz: "US/Eastern", lat: 38.34982, lng: -81.632623 },
    { label: "Cheyenne, WY", state: "WY", tz: "US/Mountain", lat: 41.139981, lng: -104.820246 },
    { label: "Billings, MT", state: "MT", tz: "US/Mountain", lat: 45.783286, lng: -108.50069 }
  ];

  const WEATHER_CONDITIONS = [
    "Fair",
    "Mostly Cloudy",
    "Cloudy",
    "Partly Cloudy",
    "Light Rain",
    "Rain",
    "Heavy Rain",
    "Fog",
    "Shallow Fog",
    "Patches of Fog",
    "Haze",
    "Light Snow",
    "Snow",
    "Heavy Snow",
    "Wintry Mix",
    "Light Drizzle",
    "Drizzle",
    "T-Storm",
    "Heavy T-Storm",
    "Thunder",
    "Thunder in the Vicinity",
    "Light Rain with Thunder",
    "Showers in the Vicinity",
    "Fair / Windy",
    "Mostly Cloudy / Windy",
    "Cloudy / Windy",
    "Partly Cloudy / Windy",
    "Light Rain / Windy",
    "Light Snow / Windy",
    "N/A Precipitation"
  ];

  const EXTRA_STATE_NAMES = { AK: "Alaska", HI: "Hawaii" };

  function getStateFullLabel(stateCode) {
    const code = String(stateCode || "").trim().toUpperCase();
    const fullName = STATE_GEO_DATA[code]?.name || EXTRA_STATE_NAMES[code];
    return fullName ? `${fullName} (${code})` : code;
  }

  // 462 US cities and states extracted from US_Accidents_Last_3_Years.csv (all 50 states + DC)
  const US_CITY_STATE_DIRECTORY = [
    ["Abington", "MA"], ["Addison", "IL"], ["Akron", "OH"], ["Albany", "NY"], ["Albuquerque", "NM"], ["Alexandria", "VA"], ["Anaheim", "CA"], ["Anchorage", "AK"], ["Anderson", "SC"], ["Ann Arbor", "MI"], ["Antioch", "TN"], ["Appleton", "WI"], ["Argusville", "ND"], ["Arlington", "TX"], ["Arlington", "VA"], ["Asheville", "NC"], ["Ashland", "OR"], ["Atlanta", "GA"], ["Augusta", "GA"], ["Augusta", "ME"], ["Aurora", "CO"], ["Austin", "TX"], ["Azusa", "CA"], ["Bakersfield", "CA"], ["Baldwin Park", "CA"], ["Baltimore", "MD"], ["Baton Rouge", "LA"], ["Bear", "DE"], ["Bellevue", "NE"], ["Bellevue", "WA"], ["Bellows Falls", "VT"], ["Bend", "OR"], ["Benton", "AR"], ["Beresford", "SD"], ["Berkeley", "CA"], ["Bethesda", "MD"], ["Biddeford", "ME"], ["Billings", "MT"], ["Birmingham", "AL"], ["Bloomington", "CA"], ["Boca Raton", "FL"], ["Boiling Springs", "SC"], ["Boise", "ID"], ["Bonita Springs", "FL"], ["Boston", "MA"], ["Bow", "NH"], ["Bozeman", "MT"], ["Bradenton", "FL"], ["Braintree", "MA"], ["Bridgeport", "CT"], ["Broken Arrow", "OK"], ["Bronx", "NY"], ["Brookfield", "WI"], ["Brooklyn", "NY"], ["Brooksville", "FL"], ["Buffalo", "NY"], ["Burbank", "CA"], ["Carson", "CA"], ["Carson City", "NV"], ["Cary", "NC"], ["Casa Blanca", "NM"], ["Castro Valley", "CA"], ["Cedar Rapids", "IA"], ["Centreville", "VA"], ["Cerritos", "CA"], ["Chandler", "AZ"], ["Charleston", "SC"], ["Charleston", "WV"], ["Charlotte", "NC"], ["Charlottesville", "VA"], ["Chattanooga", "TN"], ["Chesapeake", "VA"], ["Cheyenne", "WY"], ["Chicago", "IL"], ["Chino", "CA"], ["Cincinnati", "OH"], ["Claymont", "DE"], ["Clearwater", "FL"], ["Cleveland", "OH"], ["Clifton", "NJ"], ["Clinton", "MT"], ["Colchester", "VT"], ["Colorado Springs", "CO"], ["Colton", "CA"], ["Columbia", "SC"], ["Columbus", "OH"], ["Compton", "CA"], ["Concord", "CA"], ["Concord", "NH"], ["Conway", "SC"], ["Corona", "CA"], ["Costa Mesa", "CA"], ["Council Bluffs", "IA"], ["Covington", "KY"], ["Cranston", "RI"], ["Dallas", "TX"], ["Davenport", "FL"], ["Dayton", "OH"], ["Decatur", "GA"], ["Deming", "NM"], ["Denver", "CO"], ["Des Moines", "IA"], ["Detroit", "MI"], ["Diamond Bar", "CA"], ["Dorchester", "MA"], ["Dothan", "AL"], ["Downers Grove", "IL"], ["Downey", "CA"], ["Draper", "UT"], ["Duncan", "SC"], ["Durham", "NC"], ["Eagle", "ID"], ["Easley", "SC"], ["East Hartford", "CT"], ["East Providence", "RI"], ["Edison", "NJ"], ["Edmond", "OK"], ["El Monte", "CA"], ["El Paso", "TX"], ["Elk River", "MN"], ["Elko", "NV"], ["Elmhurst", "IL"], ["Emeryville", "CA"], ["Englewood", "CO"], ["Erlanger", "KY"], ["Escondido", "CA"], ["Etna", "ME"], ["Evanston", "WY"], ["Fairfax", "VA"], ["Fairfax", "VT"], ["Fairfield", "CA"], ["Fallbrook", "CA"], ["Fallon", "NV"], ["Falls Church", "VA"], ["Fargo", "ND"], ["Fayetteville", "AR"], ["Flint", "MI"], ["Florence", "SC"], ["Flushing", "NY"], ["Fontana", "CA"], ["Fort Bridger", "WY"], ["Fort Lauderdale", "FL"], ["Fort Lee", "NJ"], ["Fort Mill", "SC"], ["Fort Mitchell", "KY"], ["Fort Myers", "FL"], ["Fort Smith", "AR"], ["Fort Worth", "TX"], ["Frederick", "MD"], ["Fredericksburg", "VA"], ["Fremont", "CA"], ["Fresno", "CA"], ["Ft Mitchell", "KY"], ["Gaffney", "SC"], ["Gallup", "NM"], ["Garden City", "ID"], ["Garden Grove", "CA"], ["Gardena", "CA"], ["Garland", "TX"], ["Garner", "NC"], ["Gary", "IN"], ["Glendale", "AZ"], ["Glendora", "CA"], ["Golden", "CO"], ["Grand Prairie", "TX"], ["Grand Rapids", "MI"], ["Green Bay", "WI"], ["Greenfield", "IN"], ["Greensboro", "NC"], ["Greenville", "SC"], ["Greer", "SC"], ["Gretna", "NE"], ["Hacienda Heights", "CA"], ["Halethorpe", "MD"], ["Hammond", "IN"], ["Hampton", "VA"], ["Harrisburg", "PA"], ["Hartford", "CT"], ["Hattiesburg", "MS"], ["Hayward", "CA"], ["Hazelwood", "MO"], ["Henrico", "VA"], ["Hesperia", "CA"], ["Hialeah", "FL"], ["Highland Park", "MI"], ["Hillsboro", "ND"], ["Hollywood", "FL"], ["Homestead", "FL"], ["Honolulu", "HI"], ["Hooksett", "NH"], ["Houston", "TX"], ["Huntington", "WV"], ["Huntsville", "AL"], ["Hyattsville", "MD"], ["Independence", "MO"], ["Indianapolis", "IN"], ["Inglewood", "CA"], ["Inman", "SC"], ["Iowa City", "IA"], ["Irmo", "SC"], ["Irvine", "CA"], ["Irving", "TX"], ["Jackson", "MS"], ["Jacksonville", "FL"], ["Jamaica", "NY"], ["Jamestown", "ND"], ["Jersey City", "NJ"], ["Kalispell", "MT"], ["Kansas City", "KS"], ["Kansas City", "MO"], ["Kissimmee", "FL"], ["Klamath Falls", "OR"], ["Knoxville", "TN"], ["La Puente", "CA"], ["La Vista", "NE"], ["Lafayette", "LA"], ["Lakeland", "FL"], ["Lancaster", "PA"], ["Laramie", "WY"], ["Las Cruces", "NM"], ["Lebanon", "IN"], ["Lehi", "UT"], ["Lehigh Acres", "FL"], ["Lenexa", "KS"], ["Lexington", "KY"], ["Lexington", "SC"], ["Lincoln", "NE"], ["Lincoln", "RI"], ["Little Rock", "AR"], ["Livermore", "CA"], ["Livingston", "MT"], ["Lombard", "IL"], ["Long Beach", "CA"], ["Lorton", "VA"], ["Los Angeles", "CA"], ["Los Gatos", "CA"], ["Louisville", "KY"], ["Lynwood", "CA"], ["Macon", "GA"], ["Madera", "CA"], ["Madison", "AL"], ["Madison", "TN"], ["Madison", "WI"], ["Malad City", "ID"], ["Manassas", "VA"], ["Manchester", "NH"], ["Mandan", "ND"], ["Mankato", "MN"], ["Manor", "TX"], ["Marietta", "GA"], ["Martinsburg", "WV"], ["Melbourne", "FL"], ["Memphis", "TN"], ["Merced", "CA"], ["Meriden", "CT"], ["Meridian", "ID"], ["Merrillville", "IN"], ["Merrimack", "NH"], ["Mesa", "AZ"], ["Mesquite", "TX"], ["Metairie", "LA"], ["Miami", "FL"], ["Middletown", "DE"], ["Midlothian", "VA"], ["Milton", "MA"], ["Milwaukee", "WI"], ["Minneapolis", "MN"], ["Mira Loma", "CA"], ["Missoula", "MT"], ["Mobile", "AL"], ["Modesto", "CA"], ["Montgomery", "AL"], ["Monticello", "MN"], ["Moreno Valley", "CA"], ["Morgantown", "WV"], ["Moss Point", "MS"], ["Mountain View", "CA"], ["Murrieta", "CA"], ["Mustang", "OK"], ["Myrtle Beach", "SC"], ["Nampa", "ID"], ["Napa", "CA"], ["Naples", "FL"], ["Nashua", "NH"], ["Nashville", "TN"], ["New Castle", "DE"], ["New Orleans", "LA"], ["New Port Richey", "FL"], ["New York", "NY"], ["Newark", "DE"], ["Newark", "NJ"], ["Newell", "SD"], ["Newfane", "VT"], ["Newhall", "CA"], ["Newport News", "VA"], ["Nitro", "WV"], ["Norcross", "GA"], ["Norfolk", "VA"], ["Norristown", "PA"], ["North Charleston", "SC"], ["North Fort Myers", "FL"], ["North Hollywood", "CA"], ["North Little Rock", "AR"], ["North Miami", "FL"], ["North Miami Beach", "FL"], ["Norwalk", "CA"], ["Norwalk", "CT"], ["Oakland", "CA"], ["Ocala", "FL"], ["Ogden", "UT"], ["Oklahoma City", "OK"], ["Olathe", "KS"], ["Omaha", "NE"], ["Ontario", "CA"], ["Opa Locka", "FL"], ["Orange", "CA"], ["Orangeburg", "SC"], ["Orlando", "FL"], ["Overland Park", "KS"], ["Pacoima", "CA"], ["Palm Harbor", "FL"], ["Palmdale", "CA"], ["Palmetto", "FL"], ["Palo Alto", "CA"], ["Papillion", "NE"], ["Pasadena", "CA"], ["Pawtucket", "RI"], ["Pearl", "MS"], ["Pendleton", "OR"], ["Pensacola", "FL"], ["Perris", "CA"], ["Petaluma", "CA"], ["Philadelphia", "PA"], ["Phoenix", "AZ"], ["Piedmont", "SC"], ["Pittsburg", "CA"], ["Pittsburgh", "PA"], ["Plant City", "FL"], ["Pleasanton", "CA"], ["Pomona", "CA"], ["Pompano Beach", "FL"], ["Port Allen", "LA"], ["Portland", "ME"], ["Portland", "OR"], ["Providence", "RI"], ["Pueblo", "CO"], ["Quincy", "MA"], ["Raleigh", "NC"], ["Rancho Cucamonga", "CA"], ["Redlands", "CA"], ["Redwood City", "CA"], ["Reno", "NV"], ["Renton", "WA"], ["Richardson", "TX"], ["Richmond", "CA"], ["Richmond", "VA"], ["Richmond", "VT"], ["Riverside", "CA"], ["Riverview", "FL"], ["Rochester", "NY"], ["Rock Hill", "SC"], ["Rock Springs", "WY"], ["Rowland Heights", "CA"], ["Saco", "ME"], ["Sacramento", "CA"], ["Saint Cloud", "MN"], ["Saint Louis", "MO"], ["Saint Paul", "MN"], ["Saint Petersburg", "FL"], ["Salem", "OR"], ["Salinas", "CA"], ["Salt Lake City", "UT"], ["San Antonio", "TX"], ["San Bernardino", "CA"], ["San Diego", "CA"], ["San Francisco", "CA"], ["San Jose", "CA"], ["San Leandro", "CA"], ["San Mateo", "CA"], ["Sandy", "UT"], ["Santa Ana", "CA"], ["Santa Barbara", "CA"], ["Santa Monica", "CA"], ["Santa Rosa", "CA"], ["Santa Rosa", "NM"], ["Sarasota", "FL"], ["Scottsdale", "AZ"], ["Seattle", "WA"], ["Seneca", "SC"], ["Shawnee", "KS"], ["Sherman Oaks", "CA"], ["Shreveport", "LA"], ["Silver Spring", "MD"], ["Simpsonville", "SC"], ["South Charleston", "WV"], ["Southaven", "MS"], ["Southfield", "MI"], ["Sparks", "NV"], ["Spartanburg", "SC"], ["Spokane", "WA"], ["Springfield", "MO"], ["Springfield", "VA"], ["St Louis", "MO"], ["St Petersburg", "FL"], ["Stafford", "VA"], ["Staten Island", "NY"], ["Sterling", "VA"], ["Stockton", "CA"], ["Stowe", "VT"], ["Suitland", "DC"], ["Summerville", "SC"], ["Sumter", "SC"], ["Sylmar", "CA"], ["Syracuse", "NY"], ["Tacoma", "WA"], ["Tallahassee", "FL"], ["Tampa", "FL"], ["Taylors", "SC"], ["Tempe", "AZ"], ["Toledo", "OH"], ["Torrance", "CA"], ["Tracy", "CA"], ["Tucson", "AZ"], ["Tulsa", "OK"], ["Tuscaloosa", "AL"], ["Tustin", "CA"], ["Tyler", "TX"], ["Union", "NJ"], ["Urbandale", "IA"], ["Vacaville", "CA"], ["Vallejo", "CA"], ["Valley City", "ND"], ["Van Nuys", "CA"], ["Vancouver", "WA"], ["Ventura", "CA"], ["Vicksburg", "MS"], ["Virginia Beach", "VA"], ["Visalia", "CA"], ["Walnut Creek", "CA"], ["Wamsutter", "WY"], ["Warwick", "RI"], ["Washington", "DC"], ["Waterbury", "CT"], ["Waukesha", "WI"], ["Wells", "NV"], ["West Chester", "PA"], ["West Chicago", "IL"], ["West Columbia", "SC"], ["West Covina", "CA"], ["West Memphis", "AR"], ["West Palm Beach", "FL"], ["West Valley City", "UT"], ["West des Moines", "IA"], ["Whittier", "CA"], ["Wichita", "KS"], ["Wilmington", "DE"], ["Woodbridge", "VA"], ["Woodside", "NY"], ["Yarmouth", "ME"], ["Yonkers", "NY"], ["York", "PA"], ["Yukon", "OK"]
  ];

  const SEVERITY_META = {
    1: { label: "Minor Impact", desc: "Minimal traffic disruption and short delay expected.", color: "#059669" },
    2: { label: "Moderate Impact", desc: "Noticeable traffic slowdown or single-lane obstruction.", color: "#d97706" },
    3: { label: "Serious Impact", desc: "Significant delay requiring active traffic management.", color: "#ea580c" },
    4: { label: "Severe / Critical Impact", desc: "Major corridor disruption or extended closure likely.", color: "#dc2626" }
  };

  const SCENARIOS = {
    dayClearLA: {
      cityLabel: "Los Angeles, CA",
      Start_Lat: 34.052235, Start_Lng: -118.243683,
      State: "CA", Timezone: "US/Pacific", Weather_Condition: "Fair",
      Junction: 0, Traffic_Signal: 0,
      Month: 6, Day: 14, Hour: 11, DayOfWeek: 2,
      IsWeekend: 0, IsRushHour: 0, IsNight: 0
    },
    rushRainNYC: {
      cityLabel: "New York, NY",
      Start_Lat: 40.758896, Start_Lng: -73.98513,
      State: "NY", Timezone: "US/Eastern", Weather_Condition: "Light Rain",
      Junction: 1, Traffic_Signal: 1,
      Month: 11, Day: 18, Hour: 17, DayOfWeek: 4,
      IsWeekend: 0, IsRushHour: 1, IsNight: 0
    },
    nightSnowChicago: {
      cityLabel: "Chicago, IL",
      Start_Lat: 41.878113, Start_Lng: -87.629799,
      State: "IL", Timezone: "US/Central", Weather_Condition: "Light Snow",
      Junction: 1, Traffic_Signal: 0,
      Month: 1, Day: 22, Hour: 23, DayOfWeek: 5,
      IsWeekend: 1, IsRushHour: 0, IsNight: 1
    },
    junctionMiami: {
      cityLabel: "Miami, FL",
      Start_Lat: 25.761681, Start_Lng: -80.191788,
      State: "FL", Timezone: "US/Eastern", Weather_Condition: "Heavy T-Storm",
      Junction: 1, Traffic_Signal: 1,
      Month: 8, Day: 9, Hour: 18, DayOfWeek: 1,
      IsWeekend: 0, IsRushHour: 1, IsNight: 0
    }
  };

  const DEFAULT_FORM_VALUES = { ...SCENARIOS.dayClearLA };
  const RUSH_HOURS = new Set([7, 8, 9, 16, 17, 18, 19]);
  const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const NUMERIC_FEATURE_NAMES = new Set([
    "Start_Lat", "Start_Lng", "Junction", "Traffic_Signal",
    "Month", "Day", "Hour", "DayOfWeek", "IsWeekend", "IsRushHour", "IsNight"
  ]);

  const appState = {
    apiBaseUrl: getInitialApiBaseUrl(),
    user: null,
    isCheckingSession: true,
    isHandlingExpiredSession: false,
    backendConnected: false,
    modelInfo: null,
    historyRecords: [],
    dashboardRecords: [],
    activeModalRecord: null,
    isPredicting: false,
    geoConsistent: true,
    nearestMatchedState: null,
    emergencyLocation: null,
    selectedEmergencyCity: null,
    isSearchingHospitals: false,
    isSearchingAmbulance: false,
    isSubmittingEmergency: false,
    hotspotMap: null,
    hotspotLayerGroup: null,
    hotspotsLoaded: false,
    isLoadingHotspots: false,
    hotspotRequestSeq: 0
  };

  // ==================== HELPERS ====================
  const $ = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getDefaultApiBaseUrl() {
    if (
      (window.location.protocol === "http:" || window.location.protocol === "https:") &&
      window.location.port !== "5500"
    ) {
      return window.location.origin;
    }
    return DEFAULT_BACKEND_URL;
  }

  function getInitialApiBaseUrl() {
    const saved = localStorage.getItem(STORAGE_KEY_API);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, "");
    }
    return getDefaultApiBaseUrl();
  }

  function formatTimestamp(isoString) {
    if (!isoString) return "--";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  // ==================== API CLIENT ====================
  async function apiRequest(path, options = {}) {
    const url = `${appState.apiBaseUrl}${path}`;
    const config = {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    };

    let response;
    try {
      response = await fetch(url, config);
    } catch (networkErr) {
      const err = new Error(
        `Unable to reach ${appState.apiBaseUrl}. Ensure FastAPI is running on port 5000 and CORS is enabled if serving the frontend from another origin.`
      );
      err.isNetworkError = true;
      err.cause = networkErr;
      throw err;
    }

    let payload = null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = text ? { detail: text } : null;
    }

    if (!response.ok) {
      let detailMessage = `HTTP ${response.status} ${response.statusText}`;
      if (payload && payload.detail) {
        if (Array.isArray(payload.detail)) {
          detailMessage = payload.detail
            .map((item) => {
              const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : "input";
              return `${field}: ${item.msg}`;
            })
            .join("; ");
        } else if (typeof payload.detail === "object") {
          detailMessage = payload.detail.message || JSON.stringify(payload.detail);
        } else {
          detailMessage = String(payload.detail);
        }
      }
      const err = new Error(detailMessage);
      err.status = response.status;
      if (
        response.status === 401 &&
        appState.user &&
        !path.startsWith("/auth/")
      ) {
        handleExpiredSession();
      }
      throw err;
    }

    return payload;
  }

  // ==================== ACCOUNT ACCESS ====================
  function setAuthMessage(message, type = "info") {
    const element = $("authMessage");
    element.textContent = message;
    element.className = `auth-message ${type}`;
  }

  function clearAuthMessage() {
    $("authMessage").textContent = "";
    $("authMessage").className = "auth-message hidden";
  }

  function showAuthMode(mode) {
    const registering = mode === "register";
    $("loginForm").classList.toggle("hidden", registering);
    $("registerForm").classList.toggle("hidden", !registering);
    $("showLoginTab").classList.toggle("active", !registering);
    $("showRegisterTab").classList.toggle("active", registering);
    $("showLoginTab").setAttribute("aria-selected", String(!registering));
    $("showRegisterTab").setAttribute("aria-selected", String(registering));
    $("authTitle").textContent = registering ? "Create your account" : "Welcome back";
    $("authSubtitle").textContent = registering
      ? "Set up your secure RoadGuardAI account."
      : "Sign in to continue to your RoadGuardAI dashboard.";
    clearAuthMessage();
  }

  function showAuthScreen(message = "", type = "info") {
    appState.user = null;
    appState.isHandlingExpiredSession = false;
    $("accountControls").classList.add("hidden");
    $("appShell").classList.add("hidden");
    $("appShell").setAttribute("aria-hidden", "true");
    $("authScreen").classList.remove("hidden");
    if (message) setAuthMessage(message, type);
  }

  async function showApplication(user) {
    appState.user = user;
    appState.isHandlingExpiredSession = false;
    $("currentUserName").textContent = user.full_name;
    $("accountControls").classList.remove("hidden");
    $("authScreen").classList.add("hidden");
    $("appShell").classList.remove("hidden");
    $("appShell").setAttribute("aria-hidden", "false");
    await refreshDashboardData();
    loadHistory();
    loadModelInfo();
  }

  function handleExpiredSession() {
    if (!appState.user || appState.isHandlingExpiredSession) return;
    appState.isHandlingExpiredSession = true;
    $("accountControls").classList.add("hidden");
    showAuthScreen("Your session expired. Please sign in again.", "info");
  }

  function setFormLoading(button, loading, text) {
    button.disabled = loading;
    button.querySelector("span").textContent = loading ? text : button.dataset.label;
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    if (appState.isCheckingSession) return;
    clearAuthMessage();
    const button = $("loginSubmitBtn");
    if (!button.dataset.label) button.dataset.label = button.querySelector("span").textContent;
    setFormLoading(button, true, "Signing in...");

    try {
      const result = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: $("loginIdentifier").value.trim(),
          password: $("loginPassword").value,
          remember_me: $("rememberMe").checked
        })
      });
      $("loginPassword").value = "";
      await showApplication(result.user);
    } catch (error) {
      setAuthMessage(error.message || "Unable to sign in. Please try again.", "error");
    } finally {
      setFormLoading(button, false, "");
    }
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault();
    if (appState.isCheckingSession) return;
    clearAuthMessage();
    if ($("registerPassword").value !== $("registerConfirmPassword").value) {
      setAuthMessage("Your passwords do not match.", "error");
      $("registerConfirmPassword").focus();
      return;
    }
    if (!$("registerTerms").checked) {
      setAuthMessage("Please accept the Terms & Conditions to continue.", "error");
      return;
    }

    const button = $("registerSubmitBtn");
    if (!button.dataset.label) button.dataset.label = button.querySelector("span").textContent;
    setFormLoading(button, true, "Creating account...");

    try {
      const result = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: $("registerFullName").value.trim(),
          email: $("registerEmail").value.trim(),
          username: $("registerUsername").value.trim(),
          password: $("registerPassword").value,
          confirm_password: $("registerConfirmPassword").value,
          terms_accepted: $("registerTerms").checked
        })
      });
      $("registerForm").reset();
      updatePasswordStrength("");
      showAuthMode("login");
      $("loginIdentifier").value = result.user.email;
      setAuthMessage("Account created successfully. Sign in with your new credentials.", "success");
      $("loginPassword").focus();
    } catch (error) {
      setAuthMessage(error.message || "Unable to create your account. Please try again.", "error");
    } finally {
      setFormLoading(button, false, "");
    }
  }

  async function handleLogout() {
    const button = $("logoutBtn");
    button.disabled = true;
    button.textContent = "Signing out...";
    try {
      await apiRequest("/auth/logout", { method: "POST" });
      $("loginForm").reset();
      showAuthMode("login");
      showAuthScreen();
    } catch (error) {
      showGlobalAlert("Sign-out failed", error.message || "Please try again.");
    } finally {
      button.disabled = false;
      button.textContent = "Sign out";
    }
  }

  function updatePasswordStrength(password) {
    const meter = document.querySelector(".auth-strength-track");
    const score = [
      password.length >= 12,
      /[a-z]/.test(password) && /[A-Z]/.test(password),
      /\d/.test(password),
      /[^A-Za-z0-9]/.test(password)
    ].filter(Boolean).length;
    meter.dataset.strength = String(score);
    meter.setAttribute("aria-valuenow", String(score));
    const labels = ["Use at least 12 characters.", "Weak", "Fair", "Good", "Strong"];
    $("passwordStrengthText").textContent = labels[score];
  }

  function wireAuthEvents() {
    $("showLoginTab").addEventListener("click", () => showAuthMode("login"));
    $("showRegisterTab").addEventListener("click", () => showAuthMode("register"));
    document.querySelectorAll("[data-show-register]").forEach((button) => {
      button.addEventListener("click", () => showAuthMode("register"));
    });
    document.querySelectorAll("[data-show-login]").forEach((button) => {
      button.addEventListener("click", () => showAuthMode("login"));
    });
    $("loginForm").addEventListener("submit", handleLoginSubmit);
    $("registerForm").addEventListener("submit", handleRegisterSubmit);
    $("logoutBtn").addEventListener("click", handleLogout);
    $("forgotPasswordLink").addEventListener("click", () => {
      setAuthMessage(
        "Password recovery is not configured yet. Please contact your RoadGuardAI administrator.",
        "info"
      );
    });
    $("registerPassword").addEventListener("input", (event) => {
      updatePasswordStrength(event.target.value);
    });
    document.querySelectorAll("[data-password-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = $(button.dataset.passwordToggle);
        const showing = input.type === "password";
        input.type = showing ? "text" : "password";
        button.textContent = showing ? "Hide" : "Show";
        button.setAttribute("aria-label", showing ? "Hide password" : "Show password");
        button.setAttribute("aria-pressed", String(showing));
      });
    });
  }

  // ==================== NAVIGATION ====================
  function openMobileSidebar() {
    $("sidebar").classList.add("open");
    $("sidebarBackdrop").classList.remove("hidden");
  }

  function closeMobileSidebar() {
    $("sidebar").classList.remove("open");
    $("sidebarBackdrop").classList.add("hidden");
  }

  function navigateTo(pageKey) {
    const meta = PAGE_META[pageKey] || PAGE_META.dashboard;
    $("pageTitle").textContent = meta.title;
    $("pageSubtitle").textContent = meta.subtitle;

    document.querySelectorAll(".nav-item").forEach((item) => {
      item.classList.toggle("active", item.dataset.page === pageKey);
    });
    document.querySelectorAll(".page-view").forEach((view) => {
      view.classList.toggle("active", view.id === `page-${pageKey}`);
    });

    closeMobileSidebar();

    if (pageKey === "dashboard") {
      refreshDashboardData();
    } else if (pageKey === "police-dashboard") {
      refreshPoliceDashboard();
    } else if (pageKey === "history") {
      loadHistory();
    } else if (pageKey === "about") {
      checkBackendHealth();
      loadModelInfo();
    } else if (pageKey === "emergency") {
      renderEmergencyLocationDisplay();
    } else if (pageKey === "hotspot-map") {
      openHotspotMapPage();
    }
  }

  // ==================== GLOBAL STATUS & HEALTH ====================
  function showGlobalAlert(title, message) {
    $("globalAlertTitle").textContent = title;
    $("globalAlertMessage").textContent = message;
    $("globalAlert").classList.remove("hidden");
  }

  function hideGlobalAlert() {
    $("globalAlert").classList.add("hidden");
  }

  function setApiStatus(mode, text) {
    const pill = $("apiStatusPill");
    pill.classList.remove("status-checking", "status-online", "status-offline");
    pill.classList.add(`status-${mode}`);
    $("apiStatusText").textContent = text;
  }

  async function checkBackendHealth() {
    setApiStatus("checking", "Checking API...");
    $("sidebarApiUrl").textContent = appState.apiBaseUrl;
    try {
      const [health, root] = await Promise.all([
        apiRequest("/health"),
        apiRequest("/").catch(() => null)
      ]);
      const ready = Boolean(health && health.status === "healthy" && health.model_loaded);
      appState.backendConnected = ready;

      if (ready) {
        setApiStatus("online", "API Connected • Ready");
        $("dashBackendStatus").textContent = "Online (Healthy)";
        hideGlobalAlert();
      } else {
        setApiStatus("offline", "Model Not Loaded");
        $("dashBackendStatus").textContent = "Degraded";
        showGlobalAlert("Model Warning", "Backend responded, but the ML model is not loaded.");
      }

      $("metaHealthStatus").textContent = health?.status ?? "--";
      $("metaModelLoaded").textContent = health?.model_loaded ? "Yes (Loaded)" : "No";
      if (root?.message) {
        $("apiStatusPill").title = `${root.message} (${root.model_status || ""})`;
      }
      return ready;
    } catch (err) {
      appState.backendConnected = false;
      setApiStatus("offline", "API Unreachable");
      $("dashBackendStatus").textContent = "Offline";
      $("metaHealthStatus").textContent = "Unreachable";
      $("metaModelLoaded").textContent = "--";
      showGlobalAlert("Backend Connection Issue", err.message);
      return false;
    }
  }

  // ==================== DASHBOARD (REAL DATA ONLY) ====================
  function renderSeverityCountsDonut(counts, total, containerId) {
    const container = $(containerId);
    if (!container) return;
    if (!total) {
      container.innerHTML = `<p class="muted-text">No predictions available yet. Run a severity prediction to populate this chart.</p>`;
      return;
    }

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let cumulativeOffset = 0;

    const donutSegments = [1, 2, 3, 4]
      .map((sev) => {
        const count = Number(counts[sev] ?? counts[String(sev)] ?? 0);
        if (!count) return "";
        const segLen = (count / total) * circumference;
        const dashArray = `${segLen.toFixed(2)} ${(circumference - segLen).toFixed(2)}`;
        const dashOffset = (-cumulativeOffset).toFixed(2);
        cumulativeOffset += segLen;
        return `<circle cx="70" cy="70" r="${radius}" fill="none" stroke="${SEVERITY_META[sev].color}" stroke-width="18" stroke-dasharray="${dashArray}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 70 70)" />`;
      })
      .join("");

    const legendRows = [1, 2, 3, 4]
      .map((sev) => {
        const count = Number(counts[sev] ?? counts[String(sev)] ?? 0);
        const pct = total ? ((count / total) * 100).toFixed(1) : "0.0";
        return `
          <div class="sev-dist-row">
            <span class="sev-badge sev-${sev}">Level ${sev}</span>
            <div class="prob-track">
              <div class="prob-fill sev-${sev}" style="width:${pct}%"></div>
            </div>
            <span class="mono">${count} (${pct}%)</span>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="sev-dist-layout">
        <svg viewBox="0 0 140 140" width="140" height="140" aria-label="Severity distribution donut chart">
          <circle cx="70" cy="70" r="${radius}" fill="none" stroke="#e2e8f0" stroke-width="18" />
          ${donutSegments}
          <text x="70" y="66" text-anchor="middle" font-size="18" font-weight="700" fill="#0b1f3a">${total}</text>
          <text x="70" y="83" text-anchor="middle" font-size="10" fill="#64748b">Predictions</text>
        </svg>
        <div class="sev-dist-legend">${legendRows}</div>
      </div>
    `;
  }

  function renderSeverityDistributionChart(records, containerId = "dashSeverityChart") {
    if (!records.length) {
      renderSeverityCountsDonut({ 1: 0, 2: 0, 3: 0, 4: 0 }, 0, containerId);
      return;
    }

    const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const r of records) {
      const s = Number(r.predicted_severity);
      if (counts[s] !== undefined) counts[s] += 1;
    }

    renderSeverityCountsDonut(counts, records.length, containerId);
  }

  function renderActivityChart(records) {
    const container = $("dashActivityChart");
    if (!records.length) {
      container.innerHTML = `<p class="muted-text">No prediction activity recorded yet.</p>`;
      return;
    }

    const byDate = new Map();
    for (const r of records) {
      if (!r.created_at) continue;
      const d = new Date(r.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      byDate.set(key, (byDate.get(key) || 0) + 1);
    }

    const entries = Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-8);

    if (!entries.length) {
      container.innerHTML = `<p class="muted-text">No timestamped records available to plot activity.</p>`;
      return;
    }

    const maxVal = Math.max(...entries.map((e) => e[1]), 1);
    const svgW = 420;
    const svgH = 180;
    const padLeft = 28;
    const padBottom = 28;
    const chartH = svgH - padBottom - 20;
    const slotW = (svgW - padLeft - 14) / entries.length;
    const barW = Math.min(34, Math.max(14, slotW * 0.56));

    const bars = entries
      .map(([dateStr, count], idx) => {
        const h = (count / maxVal) * chartH;
        const x = padLeft + idx * slotW + (slotW - barW) / 2;
        const y = 16 + (chartH - h);
        const label = dateStr.slice(5);
        return `
          <g>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" rx="4" fill="#0891b2" />
            <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#0b1f3a">${count}</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${svgH - 8}" text-anchor="middle" font-size="9.5" fill="#64748b">${escapeHtml(label)}</text>
          </g>
        `;
      })
      .join("");

    container.innerHTML = `
      <svg class="activity-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="Prediction activity by date">
        <line x1="${padLeft}" y1="${16 + chartH}" x2="${svgW - 10}" y2="${16 + chartH}" stroke="#cbd5e1" stroke-width="1" />
        ${bars}
      </svg>
    `;
  }

  function renderDashboardRecent(records) {
    const tbody = $("dashRecentTableBody");
    const recent = records.slice(0, 5);
    if (!recent.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty">No predictions recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = recent
      .map((rec, index) => {
        const sev = Number(rec.predicted_severity);
        return `
          <tr>
            <td class="mono"><strong>#${index + 1}</strong></td>
            <td class="mono">
              ID ${escapeHtml(rec.id)}
              ${appState.user?.role === "admin"
                ? `<span class="history-owner">${escapeHtml(rec.owner_name || "Legacy record")}</span>`
                : ""}
            </td>
            <td class="mono">${Number(rec.Start_Lat).toFixed(4)}, ${Number(rec.Start_Lng).toFixed(4)}</td>
            <td><span class="sev-badge sev-${sev}">Severity ${sev}</span></td>
            <td>${escapeHtml(formatTimestamp(rec.created_at))}</td>
            <td class="text-right">
              <button type="button" class="btn btn-outline btn-xs inspect-history-btn" data-id="${escapeHtml(rec.id)}">
                View Details
              </button>
              <button type="button" class="btn btn-danger btn-xs delete-history-btn" data-delete-id="${escapeHtml(rec.id)}">
                Delete
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function updateHistoryBadgeFromResponse(historyData) {
    const badge = $("navHistoryBadge");
    if (!badge) return;
    if (!historyData || typeof historyData !== "object") {
      badge.textContent = "--";
      return;
    }
    const rawTotal = historyData.total_returned;
    const count =
      typeof rawTotal === "number" && Number.isFinite(rawTotal)
        ? rawTotal
        : Array.isArray(historyData.predictions)
          ? historyData.predictions.length
          : 0;
    badge.textContent = String(count);
  }

  function updateDashboardKpis(records, totalReturned) {
    const total =
      typeof totalReturned === "number" && Number.isFinite(totalReturned)
        ? totalReturned
        : records.length;
    $("dashTotalPredictions").textContent = String(total);
    $("dashTotalNote").textContent =
      total >= 100
        ? "Latest 100 records returned to dashboard"
        : "From GET /history";

    if (!total) {
      $("dashTopSeverity").textContent = "--";
      $("dashTopSeverityShare").textContent = "No predictions yet";
      $("dashHighSeverityCount").textContent = "0";
      $("dashHighSeverityPct").textContent = "0.0% of loaded records";
      return;
    }

    const counts = {};
    let highCount = 0;
    for (const r of records) {
      const sev = Number(r.predicted_severity);
      counts[sev] = (counts[sev] || 0) + 1;
      if (sev >= 3) highCount += 1;
    }

    const topEntry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const topSev = topEntry[0];
    const topPct = ((topEntry[1] / total) * 100).toFixed(1);

    $("dashTopSeverity").textContent = `Severity ${topSev}`;
    $("dashTopSeverityShare").textContent = `${topEntry[1]} of ${total} (${topPct}%)`;
    $("dashHighSeverityCount").textContent = String(highCount);
    $("dashHighSeverityPct").textContent = `${((highCount / total) * 100).toFixed(1)}% of loaded records`;
  }

  async function refreshDashboardData() {
    await checkBackendHealth();
    try {
      const [historyData, modelInfo] = await Promise.all([
        apiRequest("/history?limit=100"),
        apiRequest("/model-info").catch(() => null)
      ]);
      if (modelInfo) {
        appState.modelInfo = modelInfo;
        $("dashModelName").textContent = `Model: ${modelInfo.model_name || "--"}`;
      }
      const records = Array.isArray(historyData?.predictions) ? historyData.predictions : [];
      appState.dashboardRecords = records;
      updateHistoryBadgeFromResponse(historyData);
      updateDashboardKpis(records, historyData?.total_returned);
      renderSeverityDistributionChart(records);
      renderActivityChart(records);
      renderDashboardRecent(records);
    } catch (err) {
      updateHistoryBadgeFromResponse(null);
      $("dashTotalPredictions").textContent = "--";
      $("dashTopSeverity").textContent = "--";
      $("dashHighSeverityCount").textContent = "--";
      $("dashSeverityChart").innerHTML = `<p class="muted-text">${escapeHtml(err.message)}</p>`;
      $("dashActivityChart").innerHTML = `<p class="muted-text">Backend unavailable.</p>`;
      $("dashRecentTableBody").innerHTML = `<tr><td colspan="6" class="table-empty">Unable to load recent predictions.</td></tr>`;
    }
  }

  // ==================== POLICE / STAKEHOLDER DASHBOARD ====================
  function setPoliceStatsStatus(message, variant = "default") {
    const box = $("policeStatsStatus");
    if (!message) {
      box.classList.add("hidden");
      box.classList.remove("is-loading", "is-error");
      return;
    }
    box.classList.remove("hidden", "is-loading", "is-error");
    if (variant === "loading") box.classList.add("is-loading");
    if (variant === "error") box.classList.add("is-error");
    box.textContent = message;
  }

  function renderPoliceStateChart(stateWise) {
    const container = $("policeStateAnalysisBox");
    const badge = $("policeStateCountBadge");

    if (!Array.isArray(stateWise) || !stateWise.length) {
      badge.classList.add("hidden");
      container.innerHTML = `<p class="muted-text">No state-wise prediction records available yet.</p>`;
      return;
    }

    badge.textContent = `${stateWise.length} ${stateWise.length === 1 ? "state" : "states"}`;
    badge.classList.remove("hidden");

    const topStates = stateWise.slice(0, 10);
    const maxVal = Math.max(...topStates.map((s) => Number(s.prediction_count) || 0), 1);
    const svgW = 440;
    const svgH = 185;
    const padLeft = 28;
    const padBottom = 28;
    const chartH = svgH - padBottom - 20;
    const slotW = (svgW - padLeft - 14) / topStates.length;
    const barW = Math.min(34, Math.max(14, slotW * 0.56));

    const bars = topStates
      .map((item, idx) => {
        const count = Number(item.prediction_count) || 0;
        const h = (count / maxVal) * chartH;
        const x = padLeft + idx * slotW + (slotW - barW) / 2;
        const y = 16 + (chartH - h);
        return `
          <g>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(3, h).toFixed(1)}" rx="4" fill="#0b1f3a" />
            <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#0b1f3a">${count}</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${svgH - 8}" text-anchor="middle" font-size="9.5" fill="#475569">${escapeHtml(item.state)}</text>
          </g>
        `;
      })
      .join("");

    const pillsHtml = stateWise
      .map(
        (item) =>
          `<span class="state-pill">${escapeHtml(item.state)}: <strong>${Number(item.prediction_count) || 0}</strong></span>`
      )
      .join("");

    container.innerHTML = `
      <div class="state-chart-wrap">
        <svg class="state-chart-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="RoadGuardAI prediction counts by state">
          <line x1="${padLeft}" y1="${16 + chartH}" x2="${svgW - 10}" y2="${16 + chartH}" stroke="#cbd5e1" stroke-width="1" />
          ${bars}
        </svg>
        <div class="state-summary-pills">${pillsHtml}</div>
      </div>
    `;
  }

  function renderPoliceInsights(stats) {
    const box = $("policeInsightsBox");
    const total = Number(stats.total_predictions || 0);
    if (!total) {
      box.innerHTML = `
        <div class="police-placeholder-box">
          <strong>No RoadGuardAI prediction insights available yet</strong>
          <p>Run predictions to generate live model-prediction insights. Scheduled stakeholder report exports will be added later.</p>
        </div>
      `;
      return;
    }

    const counts = stats.severity_counts || {};
    const c1 = Number(counts["1"] || 0);
    const c2 = Number(counts["2"] || 0);
    const c3 = Number(counts["3"] || 0);
    const c4 = Number(counts["4"] || 0);
    const dominantEntry = [
      ["1", c1],
      ["2", c2],
      ["3", c3],
      ["4", c4]
    ].sort((a, b) => b[1] - a[1])[0];

    const highSevCount = c3 + c4;
    const highSevPct = ((highSevCount / total) * 100).toFixed(1);
    const topState = Array.isArray(stats.state_wise) && stats.state_wise.length ? stats.state_wise[0] : null;

    box.innerHTML = `
      <ul class="police-insights-list">
        <li><strong>Dominant Predicted Severity:</strong> Level ${escapeHtml(dominantEntry[0])} (${dominantEntry[1]} of ${total} RoadGuardAI predictions)</li>
        <li><strong>High-Impact Predictions (Levels 3 &amp; 4):</strong> ${highSevCount} predictions (${highSevPct}%)</li>
        ${
          topState
            ? `<li><strong>Top State by Prediction Volume:</strong> ${escapeHtml(topState.state)} (${topState.prediction_count} predictions)</li>`
            : ""
        }
        <li><strong>Data Scope:</strong> ${escapeHtml(stats.data_source || "RoadGuardAI prediction_history (model predictions, not verified real-world accident counts)")}</li>
      </ul>
      <div class="police-placeholder-box">
        <strong>Exportable Stakeholder Reports — Coming Soon</strong>
        <p>Automated PDF/CSV incident briefings and multi-agency report scheduling are planned for a future update.</p>
      </div>
    `;
  }

  function setPoliceHotspotsStatus(message, mode = "default") {
    const box = $("policeHotspotsStatus");
    if (!box) return;
    box.classList.remove("is-loading", "is-error", "hidden");
    if (!message) {
      box.textContent = "";
      box.classList.add("hidden");
      return;
    }
    if (mode === "loading") box.classList.add("is-loading");
    if (mode === "error") box.classList.add("is-error");
    box.textContent = message;
  }

  async function loadPoliceTopHotspots() {
    const listEl = $("policeHotspotsList");
    if (!listEl) return;

    setPoliceHotspotsStatus(
      "Loading top 5 accident hotspots from GET /hotspots?limit=5&min_accidents=5...",
      "loading"
    );

    try {
      const data = await apiRequest("/hotspots?limit=5&min_accidents=5");
      const hotspots = Array.isArray(data?.hotspots) ? data.hotspots.slice(0, 5) : [];

      if (hotspots.length === 0) {
        setPoliceHotspotsStatus("", "default");
        listEl.innerHTML = `<p class="muted-text">No accident hotspots returned by the backend.</p>`;
        return;
      }

      setPoliceHotspotsStatus("", "default");
      listEl.innerHTML = hotspots
        .map((h, idx) => {
          const lat = Number.isFinite(Number(h.latitude)) ? Number(h.latitude).toFixed(4) : "--";
          const lng = Number.isFinite(Number(h.longitude)) ? Number(h.longitude).toFixed(4) : "--";
          const accidentCount = h.accident_count ?? "--";
          const seriousCount = h.serious_count ?? "--";
          const seriousRate = h.serious_rate_pct ?? "--";
          const color = getHotspotColor(h.serious_rate_pct);

          return `
            <div class="police-hotspot-item">
              <div class="police-hotspot-head">
                <span class="police-hotspot-coords">#${idx + 1} &bull; ${escapeHtml(lat)}, ${escapeHtml(lng)}</span>
                <span class="police-hotspot-rate">
                  <span class="hotspot-legend-dot" style="background: ${escapeHtml(color)};"></span>
                  ${escapeHtml(seriousRate)}% serious rate
                </span>
              </div>
              <div class="police-hotspot-metrics">
                <span>Accidents: <strong>${escapeHtml(accidentCount)}</strong></span>
                <span>Serious: <strong>${escapeHtml(seriousCount)}</strong></span>
              </div>
            </div>
          `;
        })
        .join("");
    } catch (err) {
      setPoliceHotspotsStatus(`Unable to load top hotspots: ${err.message}`, "error");
      listEl.innerHTML = `<p class="muted-text">Top hotspot data unavailable.</p>`;
    }
  }

  async function refreshPoliceDashboard() {
    const btn = $("policeRefreshBtn");
    btn.disabled = true;
    btn.textContent = "Loading...";
    setPoliceStatsStatus("Loading RoadGuardAI prediction statistics from GET /dashboard-stats...", "loading");
    const hotspotsPromise = loadPoliceTopHotspots();

    try {
      const stats = await apiRequest("/dashboard-stats");
      const total = Number(stats.total_predictions || 0);
      const counts = stats.severity_counts || {};
      const c1 = Number(counts["1"] || 0);
      const c2 = Number(counts["2"] || 0);
      const c3 = Number(counts["3"] || 0);
      const c4 = Number(counts["4"] || 0);
      const sev34 = c3 + c4;

      const pct = (n) => (total ? `${((n / total) * 100).toFixed(1)}% of predictions` : "0.0% of predictions");

      $("policeTotalPredictions").textContent = String(total);
      $("policeTotalNote").textContent = "RoadGuardAI model predictions (not verified real-world counts)";
      $("policeSev1Count").textContent = String(c1);
      $("policeSev1Pct").textContent = pct(c1);
      $("policeSev2Count").textContent = String(c2);
      $("policeSev2Pct").textContent = pct(c2);
      $("policeSev34Count").textContent = String(sev34);
      $("policeSev34Pct").textContent = pct(sev34);

      renderSeverityCountsDonut(
        { 1: c1, 2: c2, 3: c3, 4: c4 },
        total,
        "policeSeverityChart"
      );
      renderPoliceStateChart(stats.state_wise || []);
      renderPoliceInsights(stats);
      setPoliceStatsStatus("", "default");
    } catch (err) {
      setPoliceStatsStatus(`Unable to load dashboard statistics: ${err.message}`, "error");
      $("policeTotalPredictions").textContent = "--";
      $("policeSev1Count").textContent = "--";
      $("policeSev2Count").textContent = "--";
      $("policeSev34Count").textContent = "--";
      $("policeStateCountBadge").classList.add("hidden");
      $("policeSeverityChart").innerHTML = `<p class="muted-text">Statistics unavailable.</p>`;
      $("policeStateAnalysisBox").innerHTML = `<p class="muted-text">State-wise statistics unavailable.</p>`;
      $("policeInsightsBox").innerHTML = `
        <div class="police-placeholder-box">
          <strong>Backend data unavailable</strong>
          <p>${escapeHtml(err.message)}</p>
        </div>
      `;
    } finally {
      await hotspotsPromise;
      btn.disabled = false;
      btn.textContent = "Refresh Analytics";
    }
  }

  // ==================== LOCATION, STATE & TIMEZONE CONSISTENCY ====================
  function populatePredictSelects() {
    const stateSelect = $("State");
    const sortedStates = Object.entries(STATE_GEO_DATA).sort((a, b) => a[0].localeCompare(b[0]));
    stateSelect.innerHTML = sortedStates
      .map(([code, meta]) => `<option value="${code}">${code} — ${escapeHtml(meta.name)}</option>`)
      .join("");

    const weatherSelect = $("Weather_Condition");
    weatherSelect.innerHTML = WEATHER_CONDITIONS.map(
      (cond) => `<option value="${escapeHtml(cond)}">${escapeHtml(cond)}</option>`
    ).join("");
  }

  function populateHotspotStateSelect() {
    const select = $("hotspotStateFilter");
    if (!select) return;
    const sortedStates = Object.entries(STATE_GEO_DATA).sort((a, b) => a[0].localeCompare(b[0]));
    select.innerHTML =
      `<option value="">All states</option>` +
      sortedStates
        .map(([code, meta]) => `<option value="${code}">${code} — ${escapeHtml(meta.name)}</option>`)
        .join("");
  }

  function updateTimezoneOptionsForState(stateCode, preferredTz = null) {
    const meta = STATE_GEO_DATA[stateCode];
    const tzSelect = $("Timezone");
    if (!meta) return;

    tzSelect.innerHTML = meta.allowedTzs
      .map((tz) => `<option value="${tz}">${tz}</option>`)
      .join("");

    if (preferredTz && meta.allowedTzs.includes(preferredTz)) {
      tzSelect.value = preferredTz;
    } else {
      tzSelect.value = meta.defaultTz;
    }

    $("timezoneConstraintHint").textContent =
      meta.allowedTzs.length === 1
        ? `${meta.name} uses ${meta.defaultTz}`
        : `${meta.name} valid zones: ${meta.allowedTzs.join(", ")}`;
  }

  function isCoordInStateBounds(lat, lng, stateCode) {
    const meta = STATE_GEO_DATA[stateCode];
    if (!meta) return false;
    const [minLat, maxLat, minLng, maxLng] = meta.bounds;
    return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
  }

  function findBestStateForCoords(lat, lng) {
    const containing = [];
    for (const [code, meta] of Object.entries(STATE_GEO_DATA)) {
      if (isCoordInStateBounds(lat, lng, code)) {
        const distSq = (lat - meta.lat) ** 2 + (lng - meta.lng) ** 2;
        containing.push({ code, distSq });
      }
    }
    if (containing.length) {
      containing.sort((a, b) => a.distSq - b.distSq);
      return containing[0].code;
    }

    // Check if coordinates are broadly within continental US range before snapping
    if (lat < 24 || lat > 50 || lng < -126 || lng > -66) {
      return null;
    }

    let nearestCode = null;
    let bestDist = Infinity;
    for (const [code, meta] of Object.entries(STATE_GEO_DATA)) {
      const distSq = (lat - meta.lat) ** 2 + (lng - meta.lng) ** 2;
      if (distSq < bestDist) {
        bestDist = distSq;
        nearestCode = code;
      }
    }
    return nearestCode;
  }

  function evaluateGeoConsistency() {
    const lat = Number.parseFloat($("Start_Lat").value);
    const lng = Number.parseFloat($("Start_Lng").value);
    const stateCode = $("State").value;
    const tz = $("Timezone").value;
    const meta = STATE_GEO_DATA[stateCode];
    const banner = $("geoConsistencyBanner");
    const textEl = $("geoConsistencyText");
    const matchBtn = $("autoMatchStateBtn");

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !meta) {
      appState.geoConsistent = false;
      appState.nearestMatchedState = null;
      banner.className = "geo-consistency-banner is-mismatch";
      textEl.textContent = "Enter valid latitude and longitude coordinates.";
      matchBtn.classList.add("hidden");
      return false;
    }

    if (!meta.allowedTzs.includes(tz)) {
      appState.geoConsistent = false;
      appState.nearestMatchedState = stateCode;
      banner.className = "geo-consistency-banner is-mismatch";
      textEl.textContent = `Timezone ${tz} is not valid for ${meta.name}.`;
      matchBtn.classList.add("hidden");
      return false;
    }

    if (!isCoordInStateBounds(lat, lng, stateCode)) {
      const bestMatch = findBestStateForCoords(lat, lng);
      appState.geoConsistent = false;
      appState.nearestMatchedState = bestMatch;
      banner.className = "geo-consistency-banner is-mismatch";
      if (bestMatch) {
        textEl.textContent = `Coordinates (${lat.toFixed(3)}, ${lng.toFixed(3)}) fall outside ${meta.name} bounds (nearest match: ${bestMatch}).`;
        matchBtn.classList.remove("hidden");
      } else {
        textEl.textContent = `Coordinates (${lat.toFixed(3)}, ${lng.toFixed(3)}) are outside the contiguous US range supported by the model.`;
        matchBtn.classList.add("hidden");
      }
      return false;
    }

    appState.geoConsistent = true;
    appState.nearestMatchedState = null;
    banner.className = "geo-consistency-banner is-valid";
    textEl.textContent = `Verified: ${stateCode} (${meta.name}) • ${tz} • Coordinates consistent`;
    matchBtn.classList.add("hidden");
    return true;
  }

  // Location Autocomplete UI
  function renderLocationSuggestions(query) {
    const listEl = $("locationSuggestions");
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      listEl.classList.add("hidden");
      listEl.innerHTML = "";
      return;
    }

    const matches = US_CITY_PRESETS.filter((item) => {
      const stateName = STATE_GEO_DATA[item.state]?.name.toLowerCase() || "";
      return (
        item.label.toLowerCase().includes(trimmed) ||
        item.state.toLowerCase().includes(trimmed) ||
        stateName.includes(trimmed)
      );
    }).slice(0, 8);

    if (!matches.length) {
      listEl.classList.add("hidden");
      listEl.innerHTML = "";
      return;
    }

    listEl.innerHTML = matches
      .map(
        (m, idx) => `
        <button type="button" class="autocomplete-option" data-city-idx="${idx}" data-label="${escapeHtml(m.label)}">
          <span class="autocomplete-city">${escapeHtml(m.label)}</span>
          <span class="autocomplete-meta">${m.lat.toFixed(3)}, ${m.lng.toFixed(3)} • ${m.tz}</span>
        </button>
      `
      )
      .join("");
    listEl.classList.remove("hidden");
  }

  function applyCityPreset(city) {
    $("locationSearchInput").value = city.label;
    $("Start_Lat").value = city.lat;
    $("Start_Lng").value = city.lng;
    $("State").value = city.state;
    updateTimezoneOptionsForState(city.state, city.tz);
    $("locationSuggestions").classList.add("hidden");
    evaluateGeoConsistency();
  }

  // ==================== PREDICT FORM ====================
  function ensureSelectOption(selectEl, value) {
    const exists = Array.from(selectEl.options).some((opt) => opt.value === value);
    if (!exists && value) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = value;
      selectEl.appendChild(opt);
    }
    selectEl.value = value;
  }

  function syncToggleTags() {
    const pairs = [
      ["Junction", "junctionValTag"],
      ["Traffic_Signal", "trafficSignalValTag"],
      ["IsWeekend", "isWeekendValTag"],
      ["IsRushHour", "isRushHourValTag"],
      ["IsNight", "isNightValTag"]
    ];
    for (const [inputId, tagId] of pairs) {
      $(tagId).textContent = $(inputId).checked ? "1" : "0";
    }
  }

  function deriveTimeFlagsFromFields() {
    if (!$("autoDeriveFlags").checked) return;
    const hour = Number.parseInt($("Hour").value, 10);
    const dow = Number.parseInt($("DayOfWeek").value, 10);

    if (Number.isInteger(dow) && dow >= 0 && dow <= 6) {
      $("IsWeekend").checked = dow >= 5;
    }
    if (Number.isInteger(hour) && hour >= 0 && hour <= 23) {
      $("IsRushHour").checked = RUSH_HOURS.has(hour);
      $("IsNight").checked = hour >= 20 || hour <= 5;
    }
    syncToggleTags();
  }

  function applyDateObjectToForm(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return;
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours();
    const dayOfWeek = (date.getDay() + 6) % 7;

    $("Month").value = month;
    $("Day").value = day;
    $("Hour").value = hour;
    $("DayOfWeek").value = String(dayOfWeek);

    const pad = (n) => String(n).padStart(2, "0");
    $("incidentDateTime").value =
      `${date.getFullYear()}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(date.getMinutes())}`;

    deriveTimeFlagsFromFields();
  }

  function applyFormValues(values) {
    $("locationSearchInput").value = values.cityLabel || "";
    $("Start_Lat").value = values.Start_Lat;
    $("Start_Lng").value = values.Start_Lng;
    $("State").value = values.State;
    updateTimezoneOptionsForState(values.State, values.Timezone);
    ensureSelectOption($("Weather_Condition"), values.Weather_Condition);

    $("Junction").checked = Number(values.Junction) === 1;
    $("Traffic_Signal").checked = Number(values.Traffic_Signal) === 1;

    $("Month").value = values.Month;
    $("Day").value = values.Day;
    $("Hour").value = values.Hour;
    $("DayOfWeek").value = String(values.DayOfWeek);

    $("IsWeekend").checked = Number(values.IsWeekend) === 1;
    $("IsRushHour").checked = Number(values.IsRushHour) === 1;
    $("IsNight").checked = Number(values.IsNight) === 1;

    syncToggleTags();
    evaluateGeoConsistency();
    hideFormError();
  }

  function showFormError(title, message) {
    $("formErrorTitle").textContent = title;
    $("formErrorMessage").textContent = message;
    $("formErrorBox").classList.remove("hidden");
  }

  function hideFormError() {
    $("formErrorBox").classList.add("hidden");
  }

  function readAndValidateForm() {
    const lat = Number.parseFloat($("Start_Lat").value);
    const lng = Number.parseFloat($("Start_Lng").value);
    const month = Number.parseInt($("Month").value, 10);
    const day = Number.parseInt($("Day").value, 10);
    const hour = Number.parseInt($("Hour").value, 10);
    const dow = Number.parseInt($("DayOfWeek").value, 10);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new Error("Start_Lat must be a valid number between -90 and 90.");
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new Error("Start_Lng must be a valid number between -180 and 180.");
    }
    if (!evaluateGeoConsistency()) {
      throw new Error(
        "Location, State, and Timezone are inconsistent. Align the coordinates with the selected State or click 'Match Nearest State'."
      );
    }

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new Error("Month must be between 1 and 12.");
    }
    const maxDaysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    if (!Number.isInteger(day) || day < 1 || day > maxDaysInMonth) {
      throw new Error(`Day must be between 1 and ${maxDaysInMonth} for month ${month}.`);
    }
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
      throw new Error("Hour must be between 0 and 23.");
    }
    if (!Number.isInteger(dow) || dow < 0 || dow > 6) {
      throw new Error("DayOfWeek must be between 0 (Monday) and 6 (Sunday).");
    }

    const stateCode = $("State").value.trim();
    const timezone = $("Timezone").value.trim();
    const weather = $("Weather_Condition").value.trim();

    if (!stateCode || !timezone || !weather) {
      throw new Error("State, Timezone, and Weather_Condition are required.");
    }

    // Exact 14-feature order matching metadata["features"]
    return {
      Start_Lat: lat,
      Start_Lng: lng,
      Junction: $("Junction").checked ? 1 : 0,
      Traffic_Signal: $("Traffic_Signal").checked ? 1 : 0,
      Month: month,
      Day: day,
      Hour: hour,
      DayOfWeek: dow,
      IsWeekend: $("IsWeekend").checked ? 1 : 0,
      IsRushHour: $("IsRushHour").checked ? 1 : 0,
      IsNight: $("IsNight").checked ? 1 : 0,
      State: stateCode,
      Timezone: timezone,
      Weather_Condition: weather
    };
  }

  function renderPredictionProbChartSvg(probs, predictedSeverity) {
    const svgW = 360;
    const svgH = 148;
    const padL = 24;
    const padB = 26;
    const chartH = svgH - padB - 18;
    const slotW = (svgW - padL - 12) / 4;
    const barW = 42;

    const columns = [1, 2, 3, 4]
      .map((cls, idx) => {
        const val = Math.max(0, Math.min(1, Number(probs[String(cls)] ?? 0)));
        const h = val * chartH;
        const x = padL + idx * slotW + (slotW - barW) / 2;
        const y = 14 + (chartH - h);
        const pct = (val * 100).toFixed(1);
        const strokeAttr = cls === predictedSeverity ? 'stroke="#0b1f3a" stroke-width="2"' : "";
        return `
          <g>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${Math.max(3, h).toFixed(1)}" rx="5" fill="${SEVERITY_META[cls].color}" ${strokeAttr} />
            <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0b1f3a">${pct}%</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${svgH - 7}" text-anchor="middle" font-size="10.5" font-weight="${cls === predictedSeverity ? "700" : "500"}" fill="#334155">Sev ${cls}</text>
          </g>
        `;
      })
      .join("");

    $("predictProbSvgChart").innerHTML = `
      <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="148" role="img" aria-label="Severity class probability bar chart">
        <line x1="${padL}" y1="${14 + chartH}" x2="${svgW - 10}" y2="${14 + chartH}" stroke="#cbd5e1" stroke-width="1" />
        ${columns}
      </svg>
    `;
  }

  function renderPredictionResult(response, submittedPayload) {
    const severity = Number(response.predicted_severity);
    const meta = SEVERITY_META[severity] || {
      label: `Severity ${severity}`,
      desc: "Predicted accident severity class."
    };

    $("resultEmptyState").classList.add("hidden");
    $("resultActiveState").classList.remove("hidden");

    const idBadge = $("resultPredictionId");
    if (response.prediction_id != null) {
      idBadge.textContent = `ID #${response.prediction_id}`;
      idBadge.classList.remove("hidden");
    }

    const hero = $("severityHero");
    hero.className = `severity-hero sev-${severity}`;
    $("severityNumber").textContent = String(severity);
    $("severityLabel").textContent = meta.label;
    $("severityDesc").textContent = meta.desc;

    const probs = response.class_probabilities || {};
    const topProb = probs[String(severity)] ?? Math.max(...Object.values(probs).map(Number), 0);
    $("topConfidenceVal").textContent = `${(Number(topProb) * 100).toFixed(1)}%`;

    renderPredictionProbChartSvg(probs, severity);

    $("probabilityBars").innerHTML = [1, 2, 3, 4]
      .map((cls) => {
        const val = Number(probs[String(cls)] ?? 0);
        const pct = (val * 100).toFixed(2);
        return `
          <div class="prob-row ${cls === severity ? "is-top" : ""}">
            <span class="prob-name">Severity ${cls}</span>
            <div class="prob-track">
              <div class="prob-fill sev-${cls}" style="width:${Math.min(100, val * 100)}%"></div>
            </div>
            <span class="prob-pct">${pct}%</span>
          </div>
        `;
      })
      .join("");

    const summaryChips = [
      `${submittedPayload.State} (${submittedPayload.Timezone})`,
      `${submittedPayload.Start_Lat.toFixed(4)}, ${submittedPayload.Start_Lng.toFixed(4)}`,
      submittedPayload.Weather_Condition,
      `${submittedPayload.Month}/${submittedPayload.Day} @ ${String(submittedPayload.Hour).padStart(2, "0")}:00`,
      DAY_NAMES[submittedPayload.DayOfWeek] || `Day ${submittedPayload.DayOfWeek}`,
      submittedPayload.Junction ? "Junction: Yes" : "Junction: No",
      submittedPayload.Traffic_Signal ? "Signal: Yes" : "Signal: No"
    ];
    if (submittedPayload.IsRushHour) summaryChips.push("Rush Hour");
    if (submittedPayload.IsNight) summaryChips.push("Nighttime");
    if (submittedPayload.IsWeekend) summaryChips.push("Weekend");

    $("submittedSummaryChips").innerHTML = summaryChips
      .map((txt) => `<span class="summary-chip">${escapeHtml(txt)}</span>`)
      .join("");

    $("saveStatusMsg").textContent = response.message || "Prediction generated and saved";
  }

  async function handlePredictSubmit(event) {
    event.preventDefault();
    if (appState.isPredicting) return;

    hideFormError();
    let payload;
    try {
      payload = readAndValidateForm();
    } catch (validationErr) {
      showFormError("Invalid Input", validationErr.message);
      return;
    }

    appState.isPredicting = true;
    const submitBtn = $("predictSubmitBtn");
    submitBtn.disabled = true;
    $("predictSpinner").classList.remove("hidden");
    $("predictBtnLabel").textContent = "Running Prediction...";

    try {
      const result = await apiRequest("/predict", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      renderPredictionResult(result, payload);
      setApiStatus("online", "API Connected • Ready");
      hideGlobalAlert();
      await loadHistory();
    } catch (err) {
      showFormError(
        err.status === 503 ? "Database Unavailable (503)" : "Prediction Failed",
        err.message
      );
      if (err.isNetworkError) setApiStatus("offline", "API Unreachable");
    } finally {
      appState.isPredicting = false;
      submitBtn.disabled = false;
      $("predictSpinner").classList.add("hidden");
      $("predictBtnLabel").textContent = "Predict Accident Severity";
    }
  }

  // ==================== HISTORY ====================
  function renderHistoryTable() {
    const severityFilter = $("historySeverityFilter").value;
    const query = $("historySearchInput").value.trim().toLowerCase();
    const tbody = $("historyTableBody");

    const filtered = appState.historyRecords.filter((rec) => {
      if (severityFilter !== "all" && String(rec.predicted_severity) !== severityFilter) {
        return false;
      }
      if (query) {
        const hay = `${rec.id} ${rec.owner_name || ""} ${rec.Start_Lat} ${rec.Start_Lng} ${rec.predicted_severity}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="table-empty">
            ${appState.historyRecords.length ? "No records match your current filter." : "No predictions found yet."}
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((rec, index) => {
        const sev = Number(rec.predicted_severity);
        return `
          <tr>
            <td class="mono"><strong>#${index + 1}</strong></td>
            <td class="mono">
              ID ${escapeHtml(rec.id)}
              ${appState.user?.role === "admin"
                ? `<span class="history-owner">${escapeHtml(rec.owner_name || "Legacy record")}</span>`
                : ""}
            </td>
            <td class="mono">${Number(rec.Start_Lat).toFixed(4)}, ${Number(rec.Start_Lng).toFixed(4)}</td>
            <td><span class="sev-badge sev-${sev}">Severity ${sev}</span></td>
            <td>${escapeHtml(formatTimestamp(rec.created_at))}</td>
            <td class="text-right">
              <button type="button" class="btn btn-outline btn-xs inspect-history-btn" data-id="${escapeHtml(rec.id)}">
                View Details
              </button>
              <button type="button" class="btn btn-danger btn-xs delete-history-btn" data-delete-id="${escapeHtml(rec.id)}">
                Delete
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  async function loadHistory() {
    const selectedLimit = $("historyLimitSelect").value;
    const errorBox = $("historyErrorBox");
    errorBox.classList.add("hidden");

    try {
      const path = selectedLimit === "all"
        ? "/history"
        : `/history?limit=${encodeURIComponent(selectedLimit)}`;
      const data = await apiRequest(path);
      appState.historyRecords = Array.isArray(data?.predictions) ? data.predictions : [];
      updateHistoryBadgeFromResponse(data);
      renderHistoryTable();
    } catch (err) {
      updateHistoryBadgeFromResponse(null);
      $("historyErrorTitle").textContent =
        err.status === 503 ? "Database Unavailable (503)" : "Failed to Load History";
      $("historyErrorMessage").textContent = err.message;
      errorBox.classList.remove("hidden");
      $("historyTableBody").innerHTML = `
        <tr><td colspan="6" class="table-empty">Could not retrieve prediction history.</td></tr>
      `;
    }
  }

  async function deleteHistoryRecord(predictionId, button) {
    if (!window.confirm(`Delete prediction record ID ${predictionId}? This cannot be undone.`)) {
      return;
    }

    button.disabled = true;
    button.textContent = "Deleting...";
    try {
      await apiRequest(`/history/${encodeURIComponent(predictionId)}`, {
        method: "DELETE"
      });
      await Promise.all([loadHistory(), refreshDashboardData()]);
    } catch (err) {
      showGlobalAlert("Delete Failed", err.message);
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.textContent = "Delete";
      }
    }
  }

  // ==================== MODAL ====================
  function openModal() {
    $("historyDetailModal").classList.remove("hidden");
  }

  function closeModal() {
    $("historyDetailModal").classList.add("hidden");
    appState.activeModalRecord = null;
  }

  async function inspectHistoryRecord(predictionId) {
    appState.activeModalRecord = null;
    $("modalTitle").textContent = `Prediction Record ID ${predictionId}`;
    $("modalSubtitle").textContent = "Fetching full record from MySQL...";
    $("modalBody").innerHTML = `<p class="muted-text">Loading record details...</p>`;
    $("loadIntoFormBtn").classList.add("hidden");
    openModal();

    try {
      const rec = await apiRequest(`/history/${predictionId}`);
      appState.activeModalRecord = rec;
      const sev = Number(rec.predicted_severity);
      const probs = rec.class_probabilities || {};

      $("modalSubtitle").textContent = `Created ${formatTimestamp(rec.created_at)}`;
      $("loadIntoFormBtn").classList.remove("hidden");

      const probHtml = [1, 2, 3, 4]
        .map((cls) => {
          const val = Number(probs[String(cls)] ?? 0);
          return `
            <div class="prob-row ${cls === sev ? "is-top" : ""}">
              <span class="prob-name">Severity ${cls}</span>
              <div class="prob-track">
                <div class="prob-fill sev-${cls}" style="width:${Math.min(100, val * 100)}%"></div>
              </div>
              <span class="prob-pct">${(val * 100).toFixed(2)}%</span>
            </div>
          `;
        })
        .join("");

      const detailPairs = [
        ...(appState.user?.role === "admin"
          ? [["Owner", rec.owner_name || "Legacy record"]]
          : []),
        ["Predicted Severity", `Severity ${sev} (${SEVERITY_META[sev]?.label || ""})`],
        ["Coordinates", `${Number(rec.Start_Lat).toFixed(6)}, ${Number(rec.Start_Lng).toFixed(6)}`],
        ["State / Timezone", `${rec.State} • ${rec.Timezone}`],
        ["Weather Condition", rec.Weather_Condition],
        ["Month / Day / Hour", `${rec.Month} / ${rec.Day} @ ${String(rec.Hour).padStart(2, "0")}:00`],
        ["Day of Week", `${rec.DayOfWeek} (${DAY_NAMES[rec.DayOfWeek] || "--"})`],
        ["Roadway Controls", `Junction: ${rec.Junction} • Traffic Signal: ${rec.Traffic_Signal}`],
        ["Time Indicators", `Weekend: ${rec.IsWeekend} • RushHour: ${rec.IsRushHour} • Night: ${rec.IsNight}`]
      ];

      $("modalBody").innerHTML = `
        <div class="probabilities-section">
          <div class="section-label-row">
            <h3>Class Probabilities</h3>
            <span class="sev-badge sev-${sev}">Severity ${sev}</span>
          </div>
          <div class="probability-bars">${probHtml}</div>
        </div>
        <div class="detail-grid">
          ${detailPairs
            .map(
              ([label, val]) => `
              <div class="detail-item">
                <span>${escapeHtml(label)}</span>
                <strong>${escapeHtml(val)}</strong>
              </div>
            `
            )
            .join("")}
        </div>
      `;
    } catch (err) {
      $("modalSubtitle").textContent = "Error";
      $("modalBody").innerHTML = `
        <div class="alert alert-error">
          <div class="alert-body">
            <strong>Could not load record ID ${escapeHtml(predictionId)}</strong>
            <p>${escapeHtml(err.message)}</p>
          </div>
        </div>
      `;
    }
  }

  // ==================== ABOUT / MODEL INFO ====================
  async function loadModelInfo() {
    try {
      const info = await apiRequest("/model-info");
      appState.modelInfo = info;
      $("metaProject").textContent = info.project || "RoadGuardAI";
      $("metaModelName").textContent = info.model_name || "--";
      $("dashModelName").textContent = `Model: ${info.model_name || "--"}`;

      const acc = Number(info.accuracy || 0) * 100;
      const balAcc = Number(info.balanced_accuracy || 0) * 100;
      const macroF1 = Number(info.macro_f1 || 0) * 100;

      $("metricAccuracy").textContent = `${acc.toFixed(2)}%`;
      $("metricAccuracyBar").style.width = `${Math.min(100, acc)}%`;

      $("metricBalancedAccuracy").textContent = `${balAcc.toFixed(2)}%`;
      $("metricBalancedAccuracyBar").style.width = `${Math.min(100, balAcc)}%`;

      $("metricMacroF1").textContent = `${macroF1.toFixed(2)}%`;
      $("metricMacroF1Bar").style.width = `${Math.min(100, macroF1)}%`;

      const features = Array.isArray(info.features) ? info.features : [];
      $("featureCountBadge").textContent = `${features.length} features`;
      $("modelFeaturesList").innerHTML = features
        .map((feat) => {
          const kind = NUMERIC_FEATURE_NAMES.has(feat) ? "Numeric" : "Categorical";
          return `
            <div class="feature-item">
              <code>${escapeHtml(feat)}</code>
              <span class="feature-type-tag">${kind}</span>
            </div>
          `;
        })
        .join("");
    } catch (_err) {
      // Status banner already indicates offline API
    }
  }

  // ==================== LOCAL MODULE SETTINGS ====================
  function loadLocalModulePreferences() {
    try {
      const contact = JSON.parse(localStorage.getItem(STORAGE_KEY_EMERGENCY_CONTACT) || "{}");
      if (contact.name) $("emergencyContactName").value = contact.name;
      if (contact.phone) $("emergencyContactPhone").value = contact.phone;
    } catch (_err) {
      // Ignore invalid localStorage JSON
    }
  }

  function renderEmergencyLocationDisplay() {
    const loc = appState.emergencyLocation;
    const badge = $("emergencyCoordSourceBadge");
    if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) {
      $("emergencyLocationText").textContent = "Location not detected yet";
      $("reqLatitudeDisplay").value = "Not detected yet";
      $("reqLongitudeDisplay").value = "Not detected yet";
      if (badge) {
        badge.textContent = "No coordinates captured yet";
        badge.className = "coord-badge coord-badge-none";
      }
      return;
    }
    $("emergencyLocationText").textContent =
      `${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)} (${loc.source})`;
    $("reqLatitudeDisplay").value = loc.latitude.toFixed(6);
    $("reqLongitudeDisplay").value = loc.longitude.toFixed(6);
    if (badge) {
      if (loc.isApproximate) {
        badge.textContent = "Approximate City-Center Coordinates (Not Exact GPS)";
        badge.className = "coord-badge coord-badge-approx";
      } else {
        badge.textContent =
          loc.source === "Browser GPS" ? "Exact Browser GPS" : loc.source;
        badge.className = "coord-badge coord-badge-gps";
      }
    }
  }

  function syncEmergencyLocationFromPredictor() {
    const lat = Number.parseFloat($("Start_Lat").value);
    const lng = Number.parseFloat($("Start_Lng").value);
    const st = $("State").value || "--";
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setHospitalStatus("Predictor coordinates are invalid. Please update via Browser GPS.", "error");
      return;
    }
    appState.emergencyLocation = {
      latitude: lat,
      longitude: lng,
      source: `Synced from Predictor • ${st}`
    };
    renderEmergencyLocationDisplay();
    setHospitalStatus(
      "Location synced from Predictor. Click Find Nearby Hospitals to search within 5,000 meters.",
      "default"
    );
    setAmbulanceStatus(
      "Location synced from Predictor. Click Find Nearby Ambulance Services to search within 5,000 meters.",
      "default"
    );
  }

  function isSafeHttpUrl(raw) {
    return typeof raw === "string" && /^https?:\/\//i.test(raw.trim());
  }

  function setDirectoryStatus(boxId, message, variant = "default") {
    const box = $(boxId);
    box.classList.remove("hidden", "is-loading", "is-error");
    if (variant === "loading") box.classList.add("is-loading");
    if (variant === "error") box.classList.add("is-error");
    box.textContent = message;
  }

  function setHospitalStatus(message, variant = "default") {
    setDirectoryStatus("hospitalSearchStatus", message, variant);
  }

  function setAmbulanceStatus(message, variant = "default") {
    setDirectoryStatus("ambulanceSearchStatus", message, variant);
  }

  function renderDirectoryCards({
    items,
    total,
    badgeId,
    statusId,
    listId,
    emptyMessage,
    defaultName,
    includeOperator = false
  }) {
    const badge = $(badgeId);
    const listEl = $(listId);

    badge.textContent = `${total} found`;
    badge.classList.remove("hidden");

    if (!items.length) {
      listEl.innerHTML = "";
      listEl.classList.add("hidden");
      setDirectoryStatus(statusId, emptyMessage, "default");
      return;
    }

    $(statusId).classList.add("hidden");
    listEl.classList.remove("hidden");

    listEl.innerHTML = items
      .map((item) => {
        const name = escapeHtml(item.name || defaultName);
        const operatorHtml =
          includeOperator && item.operator
            ? `<p class="hospital-card-meta">Operator: ${escapeHtml(item.operator)}</p>`
            : "";
        const addressHtml = item.address
          ? `<p class="hospital-card-meta">${escapeHtml(item.address)}</p>`
          : "";
        const phoneTrimmed = typeof item.phone === "string" ? item.phone.trim() : "";
        const phoneHtml = phoneTrimmed
          ? `<p class="hospital-card-meta mono">Phone: ${escapeHtml(phoneTrimmed)}</p>`
          : "";

        const actions = [];
        if (phoneTrimmed) {
          const telHref = phoneTrimmed.replace(/[^+\d]/g, "");
          if (telHref) {
            actions.push(
              `<a class="btn btn-primary btn-xs" href="tel:${escapeHtml(telHref)}">Call</a>`
            );
          }
        }
        if (isSafeHttpUrl(item.website)) {
          actions.push(
            `<a class="btn btn-outline btn-xs" href="${escapeHtml(item.website.trim())}" target="_blank" rel="noopener noreferrer">Visit Website</a>`
          );
        }
        if (isSafeHttpUrl(item.map_url)) {
          actions.push(
            `<a class="btn btn-outline btn-xs" href="${escapeHtml(item.map_url.trim())}" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>`
          );
        }

        return `
          <article class="hospital-card">
            <h4 class="hospital-card-title">${name}</h4>
            ${operatorHtml}
            ${addressHtml}
            ${phoneHtml}
            ${actions.length ? `<div class="hospital-card-actions">${actions.join("")}</div>` : ""}
          </article>
        `;
      })
      .join("");
  }

  async function findNearbyHospitals() {
    if (appState.isSearchingHospitals) return;

    const loc = appState.emergencyLocation;
    if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) {
      $("hospitalCountBadge").classList.add("hidden");
      $("hospitalResultsList").classList.add("hidden");
      setHospitalStatus(
        "GPS coordinates are unavailable. Please click 'Update via Browser GPS' above to set your location before searching.",
        "error"
      );
      return;
    }

    appState.isSearchingHospitals = true;
    const btn = $("findHospitalsBtn");
    btn.disabled = true;
    btn.textContent = "Searching...";
    $("hospitalResultsList").classList.add("hidden");
    setHospitalStatus("Searching OpenStreetMap for nearby hospitals within 5,000 meters...", "loading");

    try {
      const query = new URLSearchParams({
        latitude: String(loc.latitude),
        longitude: String(loc.longitude),
        radius: "5000"
      });
      const data = await apiRequest(`/nearby-hospitals?${query.toString()}`);
      const hospitals = Array.isArray(data?.hospitals) ? data.hospitals : [];
      const total =
        typeof data?.total_hospitals === "number" && Number.isFinite(data.total_hospitals)
          ? data.total_hospitals
          : hospitals.length;
      renderDirectoryCards({
        items: hospitals,
        total,
        badgeId: "hospitalCountBadge",
        statusId: "hospitalSearchStatus",
        listId: "hospitalResultsList",
        emptyMessage: "No hospitals found within 5,000 meters of your current location.",
        defaultName: "Unnamed Hospital"
      });
    } catch (err) {
      $("hospitalCountBadge").classList.add("hidden");
      $("hospitalResultsList").classList.add("hidden");
      setHospitalStatus(`Unable to load nearby hospitals: ${err.message}`, "error");
    } finally {
      appState.isSearchingHospitals = false;
      btn.disabled = false;
      btn.textContent = "Find Nearby Hospitals";
    }
  }

  async function findNearbyAmbulanceServices() {
    if (appState.isSearchingAmbulance) return;

    const loc = appState.emergencyLocation;
    if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) {
      $("ambulanceCountBadge").classList.add("hidden");
      $("ambulanceResultsList").classList.add("hidden");
      setAmbulanceStatus(
        "GPS coordinates are unavailable. Please click 'Update via Browser GPS' on the left to set your location before searching.",
        "error"
      );
      return;
    }

    appState.isSearchingAmbulance = true;
    const btn = $("findAmbulanceBtn");
    btn.disabled = true;
    btn.textContent = "Searching...";
    $("ambulanceResultsList").classList.add("hidden");
    setAmbulanceStatus("Searching OpenStreetMap for nearby ambulance services within 5,000 meters...", "loading");

    try {
      const query = new URLSearchParams({
        latitude: String(loc.latitude),
        longitude: String(loc.longitude),
        radius: "5000"
      });
      const data = await apiRequest(`/nearby-ambulance-services?${query.toString()}`);
      const services = Array.isArray(data?.ambulance_services) ? data.ambulance_services : [];
      const total =
        typeof data?.total_ambulance_services === "number" && Number.isFinite(data.total_ambulance_services)
          ? data.total_ambulance_services
          : services.length;
      renderDirectoryCards({
        items: services,
        total,
        badgeId: "ambulanceCountBadge",
        statusId: "ambulanceSearchStatus",
        listId: "ambulanceResultsList",
        emptyMessage: "No ambulance services found within 5,000 meters of your current location.",
        defaultName: "Unnamed Ambulance Station",
        includeOperator: true
      });
    } catch (err) {
      $("ambulanceCountBadge").classList.add("hidden");
      $("ambulanceResultsList").classList.add("hidden");
      setAmbulanceStatus(`Unable to load nearby ambulance services: ${err.message}`, "error");
    } finally {
      appState.isSearchingAmbulance = false;
      btn.disabled = false;
      btn.textContent = "Find Nearby Ambulance Services";
    }
  }

  function setEmergencyRequestStatus(message, variant = "default") {
    const box = $("emergencyRequestStatus");
    if (!message) {
      box.classList.add("hidden");
      box.classList.remove("is-loading", "is-error");
      return;
    }
    box.classList.remove("hidden", "is-loading", "is-error");
    if (variant === "loading") box.classList.add("is-loading");
    if (variant === "error") box.classList.add("is-error");
    box.textContent = message;
  }

  function renderEmergencyCityDropdown(query = "") {
    const listEl = $("emergencyCityDropdown");
    const inputEl = $("emergencyCityInput");
    const trimmed = query.trim().toLowerCase();

    const matches = US_CITY_STATE_DIRECTORY.filter(([city, code]) => {
      if (!trimmed) return true;
      const fullLabel = getStateFullLabel(code).toLowerCase();
      return (
        city.toLowerCase().includes(trimmed) ||
        code.toLowerCase().includes(trimmed) ||
        fullLabel.includes(trimmed)
      );
    })
      .sort((a, b) => {
        if (!trimmed) return 0;
        const aStarts = a[0].toLowerCase().startsWith(trimmed) ? 0 : 1;
        const bStarts = b[0].toLowerCase().startsWith(trimmed) ? 0 : 1;
        return aStarts - bStarts;
      })
      .slice(0, 25);

    if (!matches.length) {
      listEl.innerHTML = `<div class="autocomplete-option"><span class="muted-text">No matching US cities found</span></div>`;
      listEl.classList.remove("hidden");
      inputEl.setAttribute("aria-expanded", "true");
      return;
    }

    listEl.innerHTML = matches
      .map(
        ([city, code]) => `
          <button
            type="button"
            class="autocomplete-option"
            data-city="${escapeHtml(city)}"
            data-state="${escapeHtml(code)}"
          >
            <span class="autocomplete-city">${escapeHtml(city)}</span>
            <span class="autocomplete-meta">${escapeHtml(getStateFullLabel(code))}</span>
          </button>
        `
      )
      .join("");
    listEl.classList.remove("hidden");
    inputEl.setAttribute("aria-expanded", "true");
  }

  function closeEmergencyCityDropdown() {
    $("emergencyCityDropdown").classList.add("hidden");
    $("emergencyCityInput").setAttribute("aria-expanded", "false");
  }

  async function reverseGeocodeCoords(lat, lng) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      const data = await res.json();
      const addr = data?.address || {};
      const streetParts = [addr.house_number, addr.road].filter(Boolean).join(" ");
      const formattedAddress = streetParts || addr.suburb || addr.neighbourhood || data?.display_name || null;
      const city = addr.city || addr.town || addr.village || addr.hamlet || null;
      const iso = addr["ISO3166-2-lvl4"] || "";
      const stateCode = iso.startsWith("US-") ? iso.slice(3).toUpperCase() : null;
      return { address: formattedAddress, city, stateCode };
    } catch (_err) {
      return null;
    }
  }

  async function lookupApproximateCityCoords(cityName, stateCode) {
    const preset = US_CITY_PRESETS.find(
      (c) => c.label.toLowerCase().startsWith(`${cityName.toLowerCase()},`) && c.state === stateCode
    );
    if (preset) {
      return { latitude: preset.lat, longitude: preset.lng };
    }

    try {
      const stateName = STATE_GEO_DATA[stateCode]?.name || EXTRA_STATE_NAMES[stateCode] || stateCode;
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&city=${encodeURIComponent(cityName)}&state=${encodeURIComponent(stateName)}&countrycodes=us`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length) {
          const lat = Number.parseFloat(rows[0].lat);
          const lng = Number.parseFloat(rows[0].lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) };
          }
        }
      }
    } catch (_err) {
      // Fallback below if geocoding service is unavailable
    }

    const fallback = STATE_GEO_DATA[stateCode];
    if (fallback) {
      return { latitude: fallback.lat, longitude: fallback.lng };
    }
    return null;
  }

  function captureEmergencyBrowserGps() {
    if (!navigator.geolocation) {
      const msg = "Browser GPS geolocation is not supported on this device.";
      setHospitalStatus(msg, "error");
      setAmbulanceStatus(msg, "error");
      setEmergencyRequestStatus(msg, "error");
      return;
    }

    const topBtn = $("gpsEmergencyLocBtn");
    const formBtn = $("useCurrentLocationBtn");
    if (topBtn) {
      topBtn.disabled = true;
      topBtn.textContent = "Detecting GPS...";
    }
    if (formBtn) {
      formBtn.disabled = true;
      formBtn.textContent = "Detecting GPS...";
    }
    setEmergencyRequestStatus("Detecting your current GPS location...", "loading");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));

        appState.emergencyLocation = {
          latitude: lat,
          longitude: lng,
          source: "Browser GPS",
          isApproximate: false
        };
        renderEmergencyLocationDisplay();
        setHospitalStatus(
          "GPS coordinates detected. Click 'Find Nearby Hospitals' to search within 5,000 meters.",
          "default"
        );
        setAmbulanceStatus(
          "GPS coordinates detected. Click 'Find Nearby Ambulance Services' to search within 5,000 meters.",
          "default"
        );

        const geo = await reverseGeocodeCoords(lat, lng);
        if (geo?.address) {
          $("emergencyAddressInput").value = geo.address;
        }
        if (geo?.city && geo?.stateCode) {
          appState.selectedEmergencyCity = {
            city: geo.city,
            stateCode: geo.stateCode,
            stateLabel: getStateFullLabel(geo.stateCode)
          };
          $("emergencyCityInput").value = geo.city;
          $("emergencyStateInput").value = getStateFullLabel(geo.stateCode);
        }

        setEmergencyRequestStatus(
          geo?.address
            ? "Location captured successfully via Browser GPS (address updated)."
            : "Location captured successfully via Browser GPS.",
          "default"
        );

        if (topBtn) {
          topBtn.disabled = false;
          topBtn.textContent = "Update via Browser GPS";
        }
        if (formBtn) {
          formBtn.disabled = false;
          formBtn.textContent = "Use My Current Location";
        }
      },
      (geoErr) => {
        let reason = geoErr.message || "Unable to detect GPS location.";
        if (geoErr.code === 1) {
          reason = "Location permission denied. Please allow browser location access or select a city.";
        } else if (geoErr.code === 2) {
          reason = "Location information is unavailable. Try again or select a city.";
        } else if (geoErr.code === 3) {
          reason = "Location request timed out. Please try again.";
        }
        setHospitalStatus(reason, "error");
        setAmbulanceStatus(reason, "error");
        setEmergencyRequestStatus(reason, "error");

        if (topBtn) {
          topBtn.disabled = false;
          topBtn.textContent = "Update via Browser GPS";
        }
        if (formBtn) {
          formBtn.disabled = false;
          formBtn.textContent = "Use My Current Location";
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function selectEmergencyCity(cityName, stateCode) {
    const stateLabel = getStateFullLabel(stateCode);
    appState.selectedEmergencyCity = {
      city: cityName,
      stateCode,
      stateLabel
    };
    $("emergencyCityInput").value = cityName;
    $("emergencyStateInput").value = stateLabel;
    closeEmergencyCityDropdown();

    setEmergencyRequestStatus(
      `Looking up approximate city-center coordinates for ${cityName}, ${stateCode}...`,
      "loading"
    );

    const coords = await lookupApproximateCityCoords(cityName, stateCode);
    if (coords) {
      appState.emergencyLocation = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        source: `Approximate City Center • ${cityName}, ${stateCode}`,
        isApproximate: true
      };
      renderEmergencyLocationDisplay();
      setEmergencyRequestStatus(
        `Approximate city-center coordinates set for ${cityName}, ${stateCode} (not your exact GPS position). Click 'Use My Current Location' for exact GPS.`,
        "default"
      );
      setHospitalStatus(
        `Using approximate city center for ${cityName}, ${stateCode}. Click 'Find Nearby Hospitals' or update via Browser GPS.`,
        "default"
      );
      setAmbulanceStatus(
        `Using approximate city center for ${cityName}, ${stateCode}. Click 'Find Nearby Ambulance Services' or update via Browser GPS.`,
        "default"
      );
    } else {
      setEmergencyRequestStatus(
        `Could not determine approximate coordinates for ${cityName}, ${stateCode}. Click 'Use My Current Location' for GPS.`,
        "error"
      );
    }
  }

  async function handleEmergencyRequestSubmit(event) {
    event.preventDefault();
    if (appState.isSubmittingEmergency) return;

    const loc = appState.emergencyLocation;
    if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) {
      $("emergencyRequestResult").classList.add("hidden");
      setEmergencyRequestStatus(
        "GPS coordinates are required. Click 'Update via Browser GPS' above before submitting an emergency request.",
        "error"
      );
      return;
    }

    const description = $("emergencyIncidentDesc").value.trim();
    if (!description) {
      $("emergencyRequestResult").classList.add("hidden");
      setEmergencyRequestStatus("Please enter an incident description before submitting.", "error");
      $("emergencyIncidentDesc").focus();
      return;
    }

    const payload = {
      latitude: loc.latitude,
      longitude: loc.longitude,
      address: $("emergencyAddressInput").value.trim() || null,
      city: $("emergencyCityInput").value.trim() || null,
      state: $("emergencyStateInput").value.trim() || null,
      incident_description: description,
      caller_phone: $("emergencyCallerPhone").value.trim() || null
    };

    appState.isSubmittingEmergency = true;
    const btn = $("submitEmergencyRequestBtn");
    btn.disabled = true;
    btn.textContent = "Submitting...";
    $("emergencyRequestResult").classList.add("hidden");
    setEmergencyRequestStatus("Submitting emergency request...", "loading");

    try {
      const res = await apiRequest("/emergency-requests", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      setEmergencyRequestStatus("", "default");
      $("emergencyRequestSuccessMsg").textContent =
        res.message || "Emergency request saved successfully";
      $("emergencyRequestId").textContent =
        res.request_id != null ? `ID #${res.request_id}` : "ID #--";
      $("emergencyRequestStatusVal").textContent =
        res.request_status === "submitted" ? "Submitted" : String(res.request_status || "Submitted");
      $("emergencyDispatchStatusVal").textContent =
        res.dispatch_status === "not_dispatched"
          ? "Not Dispatched"
          : String(res.dispatch_status || "Not Dispatched");
      $("emergencyRequestResult").classList.remove("hidden");

      // Clear incident description and phone while retaining captured location
      $("emergencyIncidentDesc").value = "";
      $("emergencyCallerPhone").value = "";
    } catch (err) {
      $("emergencyRequestResult").classList.add("hidden");
      setEmergencyRequestStatus(`Unable to submit emergency request: ${err.message}`, "error");
    } finally {
      appState.isSubmittingEmergency = false;
      btn.disabled = false;
      btn.textContent = "Submit Emergency Request";
    }
  }

  function setHotspotStatus(message, mode = "default") {
    const box = $("hotspotStatusBox");
    if (!box) return;
    box.classList.remove("is-loading", "is-error", "hidden");
    if (!message) {
      box.textContent = "";
      box.classList.add("hidden");
      return;
    }
    if (mode === "loading") box.classList.add("is-loading");
    if (mode === "error") box.classList.add("is-error");
    box.textContent = message;
  }

  function getHotspotColor(seriousRatePct) {
    const rate = Number(seriousRatePct);
    if (!Number.isFinite(rate)) return "#64748b";
    if (rate >= 50) return "#dc2626";
    if (rate >= 30) return "#ea580c";
    if (rate >= 15) return "#d97706";
    return "#16a34a";
  }

  function getHotspotRadius(count, minCount, maxCount) {
    const n = Number(count);
    if (!Number.isFinite(n) || n <= 0) return 6;
    if (maxCount <= minCount) return 11;
    const minSqrt = Math.sqrt(minCount);
    const maxSqrt = Math.sqrt(maxCount);
    const norm = (Math.sqrt(n) - minSqrt) / (maxSqrt - minSqrt);
    return Math.round(6 + norm * 16);
  }

  function initHotspotMap() {
    if (appState.hotspotMap) return true;
    const container = $("hotspotMap");
    if (!container) return false;

    if (typeof L === "undefined") {
      setHotspotStatus(
        "Leaflet map library could not be loaded. Check your network connection and reload the page.",
        "error"
      );
      return false;
    }

    const map = L.map(container, {
      center: [39.8283, -98.5795],
      zoom: 4
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    appState.hotspotMap = map;
    appState.hotspotLayerGroup = L.layerGroup().addTo(map);
    return true;
  }

  function renderHotspots(data) {
    const hotspots = Array.isArray(data?.hotspots) ? data.hotspots : [];
    $("hotspotCountBadge").textContent = `${hotspots.length} hotspot${hotspots.length === 1 ? "" : "s"}`;
    $("hotspotDataSource").textContent = data?.data_source || "US_Accidents_Last_3_Years.csv";
    $("hotspotGridSize").textContent =
      data?.grid_size_degrees != null ? `Grid cell: ${data.grid_size_degrees}°` : "Grid cell: --";

    if (!appState.hotspotMap || !appState.hotspotLayerGroup) return;
    appState.hotspotLayerGroup.clearLayers();

    const validHotspots = hotspots.filter(
      (h) => Number.isFinite(Number(h.latitude)) && Number.isFinite(Number(h.longitude))
    );

    if (validHotspots.length === 0) {
      setHotspotStatus("No accident hotspots matched the current query.", "default");
      return;
    }

    const counts = validHotspots.map((h) => Number(h.accident_count) || 0);
    const minCount = Math.min(...counts);
    const maxCount = Math.max(...counts);
    const bounds = [];

    validHotspots.forEach((h) => {
      const lat = Number(h.latitude);
      const lng = Number(h.longitude);
      const accidentCount = h.accident_count ?? "--";
      const seriousCount = h.serious_count ?? "--";
      const seriousRate = h.serious_rate_pct ?? "--";
      const avgSeverity = h.avg_severity ?? "--";
      const color = getHotspotColor(h.serious_rate_pct);
      const radius = getHotspotRadius(h.accident_count, minCount, maxCount);

      const marker = L.circleMarker([lat, lng], {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.68,
        weight: 1.5
      });

      const popupHtml = `
        <div class="hotspot-popup">
          <div class="hotspot-popup-title">Accident Hotspot Cluster</div>
          <div class="hotspot-popup-grid">
            <span class="hotspot-popup-label">accident_count</span>
            <span class="hotspot-popup-value">${escapeHtml(accidentCount)}</span>
            <span class="hotspot-popup-label">serious_count</span>
            <span class="hotspot-popup-value">${escapeHtml(seriousCount)}</span>
            <span class="hotspot-popup-label">serious_rate_pct</span>
            <span class="hotspot-popup-value">${escapeHtml(seriousRate)}%</span>
            <span class="hotspot-popup-label">avg_severity</span>
            <span class="hotspot-popup-value">${escapeHtml(avgSeverity)}</span>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.addTo(appState.hotspotLayerGroup);
      bounds.push([lat, lng]);
    });

    setHotspotStatus("", "default");
    if (bounds.length > 0) {
      appState.hotspotMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
    }
    appState.hotspotMap.invalidateSize();
  }

  async function loadHotspots() {
    if (!initHotspotMap()) return;

    const reqSeq = ++appState.hotspotRequestSeq;
    const selectedState = ($("hotspotStateFilter")?.value || "").trim();
    const selectedTime = ($("hotspotTimeFilter")?.value || "all").trim();
    const params = new URLSearchParams({
      limit: "100",
      min_accidents: "5",
      time_period: selectedTime
    });
    if (selectedState) {
      params.set("state", selectedState);
    }
    const endpoint = `/hotspots?${params.toString()}`;

    const btn = $("refreshHotspotsBtn");
    appState.isLoadingHotspots = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Loading...";
    }
    setHotspotStatus(`Loading accident hotspots from GET ${endpoint}...`, "loading");

    try {
      const data = await apiRequest(endpoint);
      if (reqSeq !== appState.hotspotRequestSeq) return;
      appState.hotspotsLoaded = true;
      renderHotspots(data);
    } catch (err) {
      if (reqSeq !== appState.hotspotRequestSeq) return;
      if (appState.hotspotLayerGroup) {
        appState.hotspotLayerGroup.clearLayers();
      }
      $("hotspotCountBadge").textContent = "0 hotspots";
      setHotspotStatus(`Unable to load accident hotspots: ${err.message}`, "error");
    } finally {
      if (reqSeq === appState.hotspotRequestSeq) {
        appState.isLoadingHotspots = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Refresh Hotspots";
        }
      }
    }
  }

  function openHotspotMapPage() {
    if (!initHotspotMap()) return;
    requestAnimationFrame(() => {
      if (appState.hotspotMap) {
        appState.hotspotMap.invalidateSize();
      }
      if (!appState.hotspotsLoaded && !appState.isLoadingHotspots) {
        loadHotspots();
      }
    });
  }

  // ==================== WIRE EVENTS ====================
  function wireEvents() {
    // Sidebar & navigation
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.page));
    });
    $("openSidebarBtn").addEventListener("click", openMobileSidebar);
    $("closeSidebarBtn").addEventListener("click", closeMobileSidebar);
    $("sidebarBackdrop").addEventListener("click", closeMobileSidebar);

    // Dashboard shortcuts
    $("dashQuickPredictBtn").addEventListener("click", () => navigateTo("predict"));
    $("dashViewAllHistoryBtn").addEventListener("click", () => navigateTo("history"));
    $("dashRefreshBtn").addEventListener("click", refreshDashboardData);
    $("policeRefreshBtn").addEventListener("click", refreshPoliceDashboard);
    $("policeViewFullMapBtn").addEventListener("click", () => navigateTo("hotspot-map"));
    $("dashRecentTableBody").addEventListener("click", (e) => {
      const deleteBtn = e.target.closest(".delete-history-btn");
      if (deleteBtn?.dataset.deleteId) {
        deleteHistoryRecord(deleteBtn.dataset.deleteId, deleteBtn);
        return;
      }
      const btn = e.target.closest(".inspect-history-btn");
      if (btn?.dataset.id) inspectHistoryRecord(btn.dataset.id);
    });

    // API settings bar
    $("apiBaseUrlInput").value = appState.apiBaseUrl;
    $("sidebarApiUrl").textContent = appState.apiBaseUrl;

    $("toggleApiConfigBtn").addEventListener("click", () => {
      const bar = $("apiConfigBar");
      const opening = bar.classList.contains("hidden");
      bar.classList.toggle("hidden");
      $("toggleApiConfigBtn").setAttribute("aria-expanded", String(opening));
    });

    $("saveApiUrlBtn").addEventListener("click", async () => {
      const raw = $("apiBaseUrlInput").value.trim().replace(/\/+$/, "");
      if (!raw) return;
      appState.apiBaseUrl = raw;
      localStorage.setItem(STORAGE_KEY_API, raw);
      appState.hotspotsLoaded = false;
      await refreshDashboardData();
      loadModelInfo();
      loadHistory();
      if ($("page-hotspot-map").classList.contains("active")) {
        loadHotspots();
      }
      if ($("page-police-dashboard").classList.contains("active")) {
        refreshPoliceDashboard();
      }
    });

    $("resetApiUrlBtn").addEventListener("click", async () => {
      localStorage.removeItem(STORAGE_KEY_API);
      appState.apiBaseUrl = getDefaultApiBaseUrl();
      $("apiBaseUrlInput").value = appState.apiBaseUrl;
      appState.hotspotsLoaded = false;
      await refreshDashboardData();
      loadModelInfo();
      loadHistory();
      if ($("page-hotspot-map").classList.contains("active")) {
        loadHotspots();
      }
      if ($("page-police-dashboard").classList.contains("active")) {
        refreshPoliceDashboard();
      }
    });

    $("dismissGlobalAlertBtn").addEventListener("click", hideGlobalAlert);

    // Quick Scenarios
    document.querySelectorAll(".chip-btn[data-scenario]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const scenario = SCENARIOS[chip.dataset.scenario];
        if (scenario) applyFormValues(scenario);
      });
    });

    $("fillCurrentTimeBtn").addEventListener("click", () => applyDateObjectToForm(new Date()));
    $("resetFormBtn").addEventListener("click", () => {
      applyFormValues(DEFAULT_FORM_VALUES);
      $("incidentDateTime").value = "";
    });

    // Location Autocomplete
    $("locationSearchInput").addEventListener("input", (e) => {
      renderLocationSuggestions(e.target.value);
    });
    $("locationSuggestions").addEventListener("click", (e) => {
      const opt = e.target.closest(".autocomplete-option");
      if (!opt) return;
      const city = US_CITY_PRESETS.find((c) => c.label === opt.dataset.label);
      if (city) applyCityPreset(city);
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".autocomplete-wrap")) {
        $("locationSuggestions").classList.add("hidden");
      }
    });

    // GPS location fill (auto-matches nearest US state & timezone)
    $("useGeolocationBtn").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showFormError("Geolocation Unsupported", "Your browser does not support GPS geolocation.");
        return;
      }
      const btn = $("useGeolocationBtn");
      btn.disabled = true;
      btn.textContent = "Locating...";
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          $("Start_Lat").value = lat;
          $("Start_Lng").value = lng;
          const matched = findBestStateForCoords(lat, lng);
          if (matched) {
            $("State").value = matched;
            updateTimezoneOptionsForState(matched);
            $("locationSearchInput").value = `GPS (${matched})`;
          }
          evaluateGeoConsistency();
          btn.disabled = false;
          btn.textContent = "Use GPS";
        },
        (geoErr) => {
          showFormError("Location Error", geoErr.message || "Unable to access device location.");
          btn.disabled = false;
          btn.textContent = "Use GPS";
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    // State -> enforce valid Timezone & consistent Coordinates
    $("State").addEventListener("change", () => {
      const st = $("State").value;
      const meta = STATE_GEO_DATA[st];
      updateTimezoneOptionsForState(st);
      const lat = Number.parseFloat($("Start_Lat").value);
      const lng = Number.parseFloat($("Start_Lng").value);
      if (meta && (!Number.isFinite(lat) || !Number.isFinite(lng) || !isCoordInStateBounds(lat, lng, st))) {
        $("Start_Lat").value = meta.lat;
        $("Start_Lng").value = meta.lng;
        $("locationSearchInput").value = "";
      }
      evaluateGeoConsistency();
    });

    $("Timezone").addEventListener("change", evaluateGeoConsistency);
    $("Start_Lat").addEventListener("input", evaluateGeoConsistency);
    $("Start_Lng").addEventListener("input", evaluateGeoConsistency);

    $("autoMatchStateBtn").addEventListener("click", () => {
      if (!appState.nearestMatchedState) return;
      const st = appState.nearestMatchedState;
      $("State").value = st;
      updateTimezoneOptionsForState(st);
      evaluateGeoConsistency();
    });

    // DateTime picker & flags
    $("incidentDateTime").addEventListener("change", (e) => {
      if (e.target.value) applyDateObjectToForm(new Date(e.target.value));
    });
    $("Hour").addEventListener("input", deriveTimeFlagsFromFields);
    $("DayOfWeek").addEventListener("change", deriveTimeFlagsFromFields);
    $("autoDeriveFlags").addEventListener("change", deriveTimeFlagsFromFields);
    ["Junction", "Traffic_Signal", "IsWeekend", "IsRushHour", "IsNight"].forEach((id) => {
      $(id).addEventListener("change", syncToggleTags);
    });

    // Submit prediction
    $("predictionForm").addEventListener("submit", handlePredictSubmit);
    $("goToHistoryBtn").addEventListener("click", () => navigateTo("history"));

    // History controls
    $("refreshHistoryBtn").addEventListener("click", loadHistory);
    $("historyLimitSelect").addEventListener("change", loadHistory);
    $("historySeverityFilter").addEventListener("change", renderHistoryTable);
    $("historySearchInput").addEventListener("input", renderHistoryTable);
    $("historyTableBody").addEventListener("click", (e) => {
      const deleteBtn = e.target.closest(".delete-history-btn");
      if (deleteBtn?.dataset.deleteId) {
        deleteHistoryRecord(deleteBtn.dataset.deleteId, deleteBtn);
        return;
      }
      const btn = e.target.closest(".inspect-history-btn");
      if (btn?.dataset.id) inspectHistoryRecord(btn.dataset.id);
    });

    // Modal
    $("closeModalBtn").addEventListener("click", closeModal);
    $("modalDismissBtn").addEventListener("click", closeModal);
    $("historyDetailModal").addEventListener("click", (e) => {
      if (e.target === $("historyDetailModal")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("historyDetailModal").classList.contains("hidden")) closeModal();
    });

    $("loadIntoFormBtn").addEventListener("click", () => {
      if (!appState.activeModalRecord) return;
      $("autoDeriveFlags").checked = false;
      applyFormValues(appState.activeModalRecord);
      closeModal();
      navigateTo("predict");
    });

    // Emergency Assistance location & nearby hospital lookup
    $("syncEmergencyLocBtn").addEventListener("click", syncEmergencyLocationFromPredictor);
    $("gpsEmergencyLocBtn").addEventListener("click", captureEmergencyBrowserGps);
    $("useCurrentLocationBtn").addEventListener("click", captureEmergencyBrowserGps);
    $("findHospitalsBtn").addEventListener("click", findNearbyHospitals);
    $("findAmbulanceBtn").addEventListener("click", findNearbyAmbulanceServices);

    // Searchable City -> Auto-filled Read-Only State
    $("emergencyCityInput").addEventListener("focus", (e) => {
      renderEmergencyCityDropdown(e.target.value);
    });
    $("emergencyCityInput").addEventListener("input", (e) => {
      const val = e.target.value;
      if (
        !appState.selectedEmergencyCity ||
        val.trim() !== appState.selectedEmergencyCity.city
      ) {
        appState.selectedEmergencyCity = null;
        $("emergencyStateInput").value = "";
      }
      renderEmergencyCityDropdown(val);
    });
    $("emergencyCityDropdown").addEventListener("click", (e) => {
      const opt = e.target.closest(".autocomplete-option[data-city]");
      if (!opt) return;
      selectEmergencyCity(opt.dataset.city, opt.dataset.state);
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#emergencyRequestForm .autocomplete-wrap")) {
        closeEmergencyCityDropdown();
      }
    });

    $("emergencyRequestForm").addEventListener("submit", handleEmergencyRequestSubmit);
    $("saveEmergencyContactBtn").addEventListener("click", () => {
      const payload = {
        name: $("emergencyContactName").value.trim(),
        phone: $("emergencyContactPhone").value.trim()
      };
      localStorage.setItem(STORAGE_KEY_EMERGENCY_CONTACT, JSON.stringify(payload));
      $("emergencyContactSavedMsg").textContent = "Saved locally in browser";
      setTimeout(() => {
        $("emergencyContactSavedMsg").textContent = "";
      }, 2500);
    });

    // Hotspot Map refresh, state filter & time-of-day filter
    $("hotspotStateFilter").addEventListener("change", loadHotspots);
    $("hotspotTimeFilter").addEventListener("change", loadHotspots);
    $("refreshHotspotsBtn").addEventListener("click", loadHotspots);

    // About / Model Info refresh
    $("refreshModelInfoBtn").addEventListener("click", () => {
      checkBackendHealth();
      loadModelInfo();
    });
  }

  // ==================== BOOTSTRAP ====================
  async function init() {
    populatePredictSelects();
    populateHotspotStateSelect();
    applyFormValues(DEFAULT_FORM_VALUES);
    loadLocalModulePreferences();
    renderEmergencyLocationDisplay();
    wireAuthEvents();
    wireEvents();

    try {
      const user = await apiRequest("/auth/me");
      await showApplication(user);
    } catch (error) {
      const message = error.status === 401
        ? ""
        : "Unable to verify your session. Check the API connection and try again.";
      showAuthScreen(message, message ? "error" : "info");
    } finally {
      appState.isCheckingSession = false;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
