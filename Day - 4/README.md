# Day 4 – EV Energy Planning and Charging/Swap Station Logic

## Project Name

**ChargeRoute – Elevation & Payload-Aware EV Delivery & Swap Planner**

## Day 4 Objective

The objective of Day 4 was to develop the EV-specific planning concept of ChargeRoute.

Unlike a normal route planner that mainly considers distance and travel time, ChargeRoute is designed to consider the factors that affect the battery requirements of commercial electric vehicles.

The main focus of this stage is to connect route information with battery consumption, payload, elevation, and charging or battery-swap requirements.

## Work Completed

During Day 4, the following areas were developed and organized:

- Continued development of the ChargeRoute EV route-planning system.
- Worked on the concept of battery-aware route planning.
- Defined the role of vehicle payload in energy consumption.
- Prepared the system for elevation-based energy analysis.
- Planned the integration of charging and battery-swap stations.
- Defined the need to consider station availability and queue time.
- Organized the application logic for future energy and station calculations.

## EV Energy Planning

The battery requirement of an electric vehicle is affected by more than the distance travelled.

ChargeRoute is designed to consider:

- Route distance
- Road elevation
- Vehicle weight
- Cargo/payload weight
- Traffic conditions
- Current battery level
- Charging or battery-swap requirements

The basic concept is:

```text
Route Information
       +
Vehicle Information
       +
Payload
       +
Elevation
       +
Traffic
       ↓
Energy Consumption Estimation
       ↓
Battery Requirement
       ↓
Charging / Swap Decision
```

## Payload-Aware Planning

Payload is an important factor for commercial EV delivery vehicles.

A vehicle carrying a heavier delivery load can require more energy than the same vehicle travelling with a lighter load.

ChargeRoute therefore includes payload as an important input to the route-planning process.

Example:

```text
Light Payload
     ↓
Lower estimated energy requirement

Heavy Payload
     ↓
Higher estimated energy requirement
```

This information can be used together with route distance and elevation when selecting a suitable route.

## Elevation-Aware Planning

Road elevation can also influence the energy required by an EV.

ChargeRoute is designed to obtain elevation information for the route and use it as part of the energy-consumption analysis.

The planned process is:

```text
Route
  ↓
Elevation Data
  ↓
Identify Elevation Changes
  ↓
Combine With Vehicle + Payload
  ↓
Estimate Energy Requirement
```

This allows the system to move beyond simple shortest-distance routing.

## Charging and Battery-Swap Stations

ChargeRoute is designed for commercial EV operations where charging or battery swapping may be required during a trip.

The system can consider stations along or near the selected route.

The planned station-selection process is:

```text
Current Route
     ↓
Find Nearby Charging / Swap Stations
     ↓
Check Station Information
     ↓
Estimate Waiting / Queue Time
     ↓
Compare Available Options
     ↓
Select Suitable Station
```

## Queue-Aware Station Selection

Distance alone is not sufficient when selecting a charging or battery-swap station.

For example:

```text
Station A
Distance: Short
Queue: Long

Station B
Distance: Slightly Longer
Queue: Short
```

ChargeRoute is designed to consider both travel requirements and predicted queue time so that the rider can choose a more practical station.

## Planned Decision Logic

The overall EV-aware planning concept is:

```text
Start
  ↓
Enter Destination
  ↓
Get Route
  ↓
Analyze Distance
  ↓
Analyze Elevation
  ↓
Consider Payload
  ↓
Estimate Battery Consumption
  ↓
Check Current Battery
  ↓
Is Battery Sufficient?
  ├── Yes → Continue Route
  │
  └── No
        ↓
   Find Charging / Swap Stations
        ↓
   Consider Queue Time
        ↓
   Select Suitable Station
        ↓
   Update Route
```

## Project Structure

The main application source code remains in its normal project locations.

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
├── Day-4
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

The Day-4 folder is used for documenting the development work and does not contain the main application source code.

## Day 4 Learning

Day 4 focused on understanding how EV-specific information can be combined with route planning.

The main concept is that the best route for an electric delivery vehicle is not always the shortest route.

A practical route may depend on:

- Distance
- Elevation
- Payload
- Battery level
- Traffic
- Charging availability
- Battery-swap availability
- Station queue time

## Next Steps

The next stage will focus on bringing the different parts of ChargeRoute together.

Planned development includes:

- Connecting frontend and backend functionality.
- Improving battery-consumption calculations.
- Integrating elevation data.
- Integrating charging and battery-swap station information.
- Improving route selection.
- Testing different payload and battery conditions.
- Preparing the final dashboard and user experience.

## Day 4 Summary

Day 4 focused on the EV-specific intelligence behind ChargeRoute.

The project is being designed to consider payload, elevation, battery requirements, and charging or battery-swap station conditions instead of relying only on the shortest route.

This forms an important part of the ChargeRoute concept: helping commercial EV riders select routes and charging decisions that are practical for real delivery conditions.