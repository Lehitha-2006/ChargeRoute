# Day 3 – Route Planning and Routing Integration

## Project Name

**ChargeRoute – Elevation & Payload-Aware EV Delivery & Swap Planner**

## Day 3 Objective

The objective of Day 3 was to develop the route-planning foundation of ChargeRoute.

The project is designed to go beyond a simple shortest-distance route by preparing the system to consider EV-specific factors such as distance, elevation, payload, battery consumption, and charging or battery-swap requirements.

## Work Completed

During Day 3, the following work was carried out:

- Continued development of the ChargeRoute application.
- Worked on the route-planning functionality.
- Prepared the application for map-based route visualization.
- Established the foundation for obtaining route information between locations.
- Organized the route-related frontend and backend components.
- Prepared the project for integration with external routing services.
- Structured the application so that additional EV-specific calculations can be added later.

## Routing Concept

A conventional navigation system may select a route primarily based on distance or travel time.

ChargeRoute is designed to use additional information when selecting a route.

The planned routing process is:

```text
Starting Location
       ↓
Destination
       ↓
Generate Possible Route
       ↓
Obtain Route Information
       ↓
Analyze Distance
       ↓
Analyze Elevation
       ↓
Consider Payload
       ↓
Estimate Battery Consumption
       ↓
Check Charging / Swap Requirements
       ↓
Recommend Suitable Route
```

## Routing Technology

The project is designed to use open and accessible mapping technologies.

### OpenStreetMap

OpenStreetMap provides map and road-network data that can be used as the geographical foundation for ChargeRoute.

### OSRM

The Open Source Routing Machine (OSRM) can be used to obtain route information between locations.

It can provide information such as:

- Route geometry
- Distance
- Estimated travel duration
- Road segments

This information can later be combined with ChargeRoute's EV energy calculations.

## EV-Aware Routing

The main difference between ChargeRoute and a basic route planner is that the system is designed to consider EV-specific requirements.

For example:

```text
Route A
Distance: Short
Elevation: High
Payload: Heavy
Battery consumption: Higher

Route B
Distance: Slightly longer
Elevation: Lower
Payload: Heavy
Battery consumption: Lower
```

In this situation, ChargeRoute should be able to identify that the shorter route may not necessarily be the most suitable route for the EV.

## Future Battery Calculation

The route information obtained during this stage will provide the foundation for estimating battery consumption.

The future energy calculation can consider factors such as:

- Distance travelled
- Road elevation
- Vehicle weight
- Cargo/payload weight
- Traffic conditions
- Vehicle efficiency
- Current battery level

The general concept is:

```text
Route Data
    +
Vehicle Data
    +
Payload
    +
Elevation
    +
Traffic
    ↓
Estimated Energy Consumption
    ↓
Battery Requirement
```

## Project Structure

The main application files remain in their original locations.

```text
ChargeRoute
│
├── Day-1
│   └── README.md
│
├── Day-2
│   └── README.md
│
├── Day-3
│   └── README.md
│
├── src/                 # Frontend source code
├── backend/             # Backend/API code
├── public/              # Public assets
├── package.json
├── package-lock.json
├── vite.config.ts
├── .gitignore
└── README.md
```

The Day-3 folder is used only to document the work completed during this stage. The actual application source code remains inside the main project structure.

## Day 3 Learning

Day 3 focused on understanding how routing can be used as the foundation for an EV-specific route-planning system.

The project is being designed so that normal route information can later be combined with elevation, payload, battery, traffic, and charging/swap-station information.

## Next Steps

The next stages will focus on making the routing system more EV-aware.

Planned development includes:

- Integrating elevation data.
- Calculating the effect of elevation on energy consumption.
- Adding payload-aware battery calculations.
- Integrating charging and battery-swap stations.
- Considering station queue times.
- Improving route selection.
- Connecting the frontend with the backend route-planning logic.

## Day 3 Summary

Day 3 established the routing foundation of ChargeRoute.

The project is moving from a basic map-based application toward an EV-aware route-planning system that can consider real-world factors affecting battery consumption and delivery operations.