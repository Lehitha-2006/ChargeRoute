# Day 2 – ChargeRoute Frontend and Map Interface

## Project Name

**ChargeRoute – Elevation & Payload-Aware EV Delivery & Swap Planner**

## Day 2 Objective

The objective of Day 2 was to start building the frontend foundation of ChargeRoute and prepare the application interface for EV route planning.

The frontend is designed to provide a simple interface where users can interact with the route-planning system and eventually view recommended EV routes, charging stations, and battery-related information.

## Work Completed

During Day 2, the following work was carried out:

- Continued development of the ChargeRoute frontend.
- Organized the frontend source code.
- Prepared the application structure for route-planning features.
- Started developing the user interface for the ChargeRoute application.
- Prepared the interface for future map and route visualization.
- Maintained the existing Vite and TypeScript project configuration.
- Kept the frontend and backend components separated for easier development.

## Frontend Technology

The ChargeRoute frontend is based on:

- React
- Vite
- TypeScript
- HTML/CSS
- Map-based visualization planned through Leaflet/Mapbox

## Planned User Interaction

The ChargeRoute interface is designed around the following workflow:

```text
User opens ChargeRoute
        ↓
Enter starting location
        ↓
Enter destination
        ↓
Enter EV information
        ↓
Enter payload/cargo weight
        ↓
Request route calculation
        ↓
Display recommended route
        ↓
Show charging/swap stations
```

## ChargeRoute Interface Goals

The interface will eventually allow the rider or fleet operator to provide information such as:

- Starting location
- Destination
- Battery level
- Vehicle type
- Payload/cargo weight
- Charging or battery-swap requirements

The calculated route can then be displayed together with relevant EV information.

## Project Structure

The main application structure remains separate from the Day-2 documentation:

```text
ChargeRoute
│
├── Day-1
│   └── README.md
│
├── Day-2
│   └── README.md
│
├── src/                 # React frontend source
├── backend/             # Backend/API source
├── public/              # Public assets
├── package.json
├── package-lock.json
├── vite.config.ts
├── .gitignore
└── README.md
```

The Day-1 and Day-2 folders are used for documenting the development process. They do not contain the main application source code.

## Day 2 Learning

Day 2 helped establish the frontend foundation required for ChargeRoute.

The project now has a clearer separation between the frontend application, backend services, and development documentation. This structure will make it easier to add route calculation, elevation analysis, battery-consumption estimation, and charging/swap station features in later stages.

## Next Steps

The next development stages will focus on connecting the frontend with route-related data and backend functionality.

Planned work includes:

- Route calculation
- Map integration
- OpenStreetMap/OSRM integration
- Elevation data retrieval
- Battery-consumption estimation
- Payload-aware energy calculations
- Charging and battery-swap station integration
- Route optimization

## Day 2 Summary

Day 2 focused on establishing and organizing the frontend foundation of ChargeRoute and preparing the application for map-based EV route planning.