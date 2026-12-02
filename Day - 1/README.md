# Day 1 – ChargeRoute Project Introduction and Setup

## Project Name

**ChargeRoute – Elevation & Payload-Aware EV Delivery & Swap Planner**

## Project Overview

ChargeRoute is an EV route-planning system designed for Indian 2W and 3W commercial electric vehicles.

Unlike a normal navigation system that mainly focuses on finding the shortest route, ChargeRoute considers real-world factors that affect EV battery consumption, such as:

- Road elevation
- Vehicle/cargo payload
- Traffic conditions
- Battery level
- Charging and battery-swap station availability
- Predicted queue time at charging or swap stations

The system aims to help EV delivery riders choose a route that is practical and energy-efficient while reducing the possibility of battery depletion during a delivery.

## Problem Statement

Electric delivery vehicles can lose a significant amount of battery depending on road conditions and the weight they are carrying.

A shortest-distance route is not always the best route for an EV. For example, a route with steep elevation changes may consume more battery than a slightly longer route with flatter roads.

Similarly, a delivery vehicle carrying a heavier payload can consume more energy than an empty vehicle.

ChargeRoute addresses this problem by considering these factors when planning a route.

## Main Objective

The main objective of ChargeRoute is to provide an **EV-aware delivery route planner** that predicts battery consumption and helps riders select suitable charging or battery-swap stations along their route.

The system is designed to:

1. Calculate routes between delivery locations.
2. Consider road elevation while estimating energy consumption.
3. Consider cargo/payload weight.
4. Consider traffic conditions.
5. Monitor the vehicle's battery requirements.
6. Identify suitable charging or battery-swap stations.
7. Consider predicted waiting/queue time at stations.
8. Recommend a practical route for the rider.

## Target Users

ChargeRoute is primarily designed for:

- EV delivery riders
- Logistics companies
- Fleet operators
- 2W/3W commercial EV users
- EV battery-swap operators
- Delivery businesses

## Proposed Technology Stack

### Frontend

- React
- Vite
- TypeScript
- Leaflet / Mapbox for map visualization

### Backend

- Python
- FastAPI
- NetworkX / OR-Tools for route and optimization logic

### External Data and APIs

- OpenStreetMap for map and road data
- OSRM for route calculation
- Open-Elevation API for elevation data

## Basic Working Flow

The planned working flow of ChargeRoute is:

```text
User / Rider
     ↓
Enter pickup and delivery location
     ↓
Enter vehicle/battery/payload information
     ↓
Route calculation
     ↓
Get road elevation and route information
     ↓
Estimate battery consumption
     ↓
Check charging / battery-swap stations
     ↓
Consider predicted station queue
     ↓
Calculate suitable route
     ↓
Display recommended route on the map
```

## Day 1 Work Completed

During Day 1, the project concept and initial technical structure were established.

### Completed

- Finalized the ChargeRoute project idea.
- Defined the main problem that the project aims to solve.
- Identified the target users.
- Defined the major features of the system.
- Selected the initial technology stack.
- Identified OpenStreetMap/OSRM and Open-Elevation as important external data sources.
- Established the initial frontend and backend project structure.
- Prepared the project for further development.

## Initial Project Structure

The project is organized into separate frontend and backend components.

```text
ChargeRoute
│
├── src/                 # Frontend source code
├── backend/             # Backend/API code
├── public/              # Public frontend assets
├── Day-1/               # Day 1 documentation
├── Day-2/               # Day 2 documentation
├── Day-3/               # Day 3 documentation
├── Day-4/               # Day 4 documentation
├── Day-5/               # Day 5 documentation
├── package.json
├── package-lock.json
├── vite.config.ts
├── .gitignore
├── .env.example
└── README.md
```

The `Day-1` to `Day-5` folders are used for documenting the development work completed on each day. The main application files such as `src`, `backend`, `public`, and configuration files remain in their required locations so that the ChargeRoute application continues to work normally.

## Expected Outcome

At the end of the project, ChargeRoute should provide a map-based route-planning interface that can help an EV delivery rider select a route based not only on distance, but also on estimated energy requirements, payload, elevation, traffic, and charging/swap-station availability.

## Future Development

The following features will be developed in the upcoming days:

- Route visualization
- EV battery and payload input
- Elevation-based energy estimation
- Charging and battery-swap station integration
- Traffic-aware routing
- Station queue estimation
- Route optimization
- Fleet/rider dashboard
- Backend API integration
- Final testing and deployment

## Day 1 Summary

Day 1 established the foundation of the **ChargeRoute – Elevation & Payload-Aware EV Delivery & Swap Planner**.

The project focuses on making EV delivery routing more practical by considering the factors that influence battery consumption and charging decisions rather than relying only on the shortest-distance route.