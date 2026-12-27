# Benchmark Tracking Dashboard

Track C++ benchmark timings, compare them with a baseline and spot slowdowns.

**Live demo:** (https://benchmark-dashboard-p6n1.onrender.com/) (free hosting: the first load may take a minute)

![Dashboard](screenshots/dashboard.png)

## How it works
C++ program → run.json → Express API → MongoDB Atlas → dashboard

## Features
- Register and log in with bcrypt-hashed passwords and server-side sessions
- Validated JSON upload
- Results table, comparison chart and configurable slowdown warning

## Benchmark method
- `std::chrono::steady_clock`, one warm-up, median of 7 timed runs
- Sorting (includes copying the input) and summing 500,000 integers
- 512×512 matrix multiplication: ijk, ikj and blocked (64×64 tiles)

## Tech stack
HTML, CSS, JavaScript, Node.js, Express, MongoDB, Chart.js, C++17

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values
3. `npm start`, then open http://localhost:3000

Benchmark: `cd cpp`, `g++ -O2 -std=c++17 benchmark.cpp -o benchmark`, `./benchmark "O2 build"`, then upload `run.json`.

## API
| Method | Route | Purpose |
|---|---|---|
| POST | /api/auth/register, /login, /logout | Account and session |
| GET | /api/auth/me | Current user |
| GET, POST | /api/runs | List and upload runs |
| PUT | /api/runs/:id/baseline | Set baseline |
| GET | /api/runs/:id/compare?threshold=5 | Compare with baseline |

## Security
httpOnly SameSite=Strict cookies, login rate limit, server-side validation, per-user data access, Helmet headers.

## Limitations
- No automated tests yet
- Shows the latest 50 runs
- Very short benchmarks are noisy
- Compiler and CPU details are not stored with each run
