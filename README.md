# TeamFlow – Project Management SaaS

**TeamFlow** is a full-stack project management platform built to help teams manage organizations, projects, tasks, team members and AI-powered workflows. It features a Docker-based backend infrastructure, Redis caching, AWS deployment, CI/CD automation and role-based access control.

🌐 **Live Demo:** [https://www.teamflowii.com](https://www.teamflowii.com)  
🔗 **API:** [https://api.teamflowii.com](https://api.teamflowii.com)  
📂 **GitHub:** [Repository](https://github.com/Aryanss02/teamflow)

---

## 🚀 Features

- 🔐 User registration, login and JWT authentication
- 🏢 Organization and workspace management
- 👥 Team member management with role-based access control (RBAC)
- 📁 Project creation and management
- ✅ Task creation, assignment, prioritization and status tracking
- 💬 Task comments and collaboration
- 🛡️ Role-based authorization (OWNER, ADMIN, MEMBER)
- 🤖 AI-powered task generation using Groq API
- 📊 AI-generated project status summaries
- ⚡ Redis caching with cache invalidation
- 🧪 Automated backend tests
- 🔄 CI/CD with GitHub Actions
- ☁️ Multi-instance backend deployment on AWS EC2
- ⚖️ AWS Application Load Balancer
- 🐳 Docker-based infrastructure

---

## 🏗️ Architecture

TeamFlow uses a multi-instance backend deployment with an AWS Application Load Balancer distributing incoming API traffic between two EC2 instances.

```mermaid
flowchart TD
    A[React Frontend - Vercel] --> B[HTTPS API]
    B --> C[AWS Application Load Balancer]
    C --> D[EC2 Server 1 - API]
    C --> E[EC2 Server 2 - API]
    D --> F[PostgreSQL]
    D --> G[Redis Cache]
    D --> H[Groq API]
    E --> F
    E --> G
    E --> H
```

### Infrastructure

| Component             | Technology                    |
| --------------------- | ----------------------------- |
| Frontend              | React.js, Vercel              |
| Backend               | Node.js, Express.js           |
| Database              | PostgreSQL                    |
| Cache                 | Redis                         |
| Containerization      | Docker                        |
| Compute               | AWS EC2                       |
| Load Balancing        | AWS Application Load Balancer |
| Deployment Automation | AWS Systems Manager (SSM)     |
| CI/CD                 | GitHub Actions                |
| AI Integration        | Groq API                      |

---

## ⚡ Performance Benchmarking

API performance was measured using ApacheBench under concurrent request workloads.

| Metric                 | Result              |
| ---------------------- | ------------------- |
| Concurrent connections | 50                  |
| Throughput             | 3,400+ requests/sec |
| P99 latency            | 65–82 ms            |
| Backend instances      | 2 EC2 instances     |

> These results represent measured benchmark endpoints and are not representative of authenticated production workload performance.

---

## 🔄 CI/CD Pipeline

TeamFlow uses GitHub Actions to automate backend testing and deployment.

```mermaid
flowchart TD
    A[Push to main] --> B[GitHub Actions]
    B --> C[Install Backend Dependencies]
    C --> D[Run Automated Tests]
    D --> E{Tests Passed?}
    E -->|Yes| F[Configure AWS Credentials]
    E -->|No| G[Fail Workflow]
    F --> H[Deploy to EC2 Server 1 via SSM]
    H --> I[Deploy to EC2 Server 2 via SSM]
    I --> J[Rebuild and Restart API Containers]
```

### Pipeline Workflow

- Triggered on pushes to `main` and pull requests targeting `main`.
- Installs backend dependencies using `npm ci`.
- Executes automated backend tests.
- Deploys only after the test job succeeds.
- Deployment runs only on pushes to the `main` branch.
- Uses AWS Systems Manager (SSM) to execute remote deployment commands.
- Pulls the latest code and rebuilds the API Docker container on both EC2 instances.

---

## 🧪 Automated Testing

TeamFlow includes automated backend tests across multiple functional areas.

**42 automated tests across 4 test suites.**

Test coverage areas include:

- Authentication
- Organization management and authorization
- Project and task operations
- Role-based access control

### Run tests

```bash
cd backend
npm test
```

Tests are also automatically executed through GitHub Actions on pushes and pull requests.

---

## 🛠️ Tech Stack

### Frontend

- React.js
- JavaScript
- Axios
- React Router
- Tailwind CSS

### Backend

- Node.js
- Express.js
- REST APIs
- JWT Authentication
- Middleware-based authorization

### Database & Caching

- PostgreSQL
- Redis

### AI

- Groq API
- Groq SDK
- AI-powered task generation
- AI-powered project summaries

### DevOps & Infrastructure

- Docker
- AWS EC2
- AWS Application Load Balancer
- AWS Systems Manager (SSM)
- GitHub Actions
- Vercel
- Git & GitHub
- Postman

---

## 📂 Project Structure

```text
TeamFlow/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   └── server.js
│   │
│   ├── tests/
│   ├── package.json
│   └── Docker configuration
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   │
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml
├── docker-compose.server2.yml
├── .github/
│   └── workflows/
│       └── test.yml
│
└── README.md
```

---

## ⚙️ Local Installation

### 1. Clone the repository

```bash
git clone https://github.com/Aryanss02/teamflow.git
cd teamflow
```

### 2. Configure backend environment variables

Create a `.env` file inside the `backend` directory.

```env
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=teamflow
DB_USER=teamflow
DB_PASSWORD=your_database_password

JWT_SECRET=your_jwt_secret

GROQ_API_KEY=your_groq_api_key
AI_MODEL=your_groq_model
```

### 3. Start PostgreSQL and Redis

From the project root:

```bash
docker compose up -d
```

Verify running containers:

```bash
docker ps
```

### 4. Install backend dependencies

```bash
cd backend
npm install
```

### 5. Start the backend

```bash
npm run dev
```

Backend:

```text
http://localhost:5000
```

### 6. Start the frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

## 🔐 Demo Account

Explore TeamFlow using the demo account:

| Field    | Value              |
| -------- | ------------------ |
| Email    | `aryank@gmail.com` |
| Password | `aryan123`         |

> Demo credentials are provided for testing the application's features.

---

## 🧩 Core Modules

### Authentication

- User registration
- User login
- JWT token generation
- Protected API routes
- Authentication middleware
- Current-user information

### Organizations

- Create and manage organizations
- View organization details
- Manage organization members
- Update member roles
- Remove members

Supported roles:

- OWNER
- ADMIN
- MEMBER

### Projects

- Create projects
- View organization projects
- View individual project details
- Update projects
- Delete projects

### Tasks

- Create and manage tasks
- Assign tasks to members
- Set priorities
- Track task statuses
- Update and delete tasks

Supported statuses:

- TODO
- IN_PROGRESS
- COMPLETED

Supported priorities:

- LOW
- MEDIUM
- HIGH

### Comments

- Create task comments
- View task comments
- Delete comments

### AI Features

**AI Task Generation**

Generate project tasks from natural-language requirements using the Groq API.

**AI Project Summary**

Generate project status summaries using project context, task statuses, priorities and progress.

---

## 🔌 API Modules

TeamFlow provides RESTful API modules for authentication, organizations, projects, tasks, comments and AI workflows.

| Module         | Endpoint             |
| -------------- | -------------------- |
| Authentication | `/api/auth`          |
| Organizations  | `/api/organizations` |
| Projects       | `/api/projects`      |
| Tasks          | `/api/tasks`         |
| Comments       | `/api/comments`      |
| AI             | `/api/ai`            |

### Authentication

| Method | Endpoint             |
| ------ | -------------------- |
| POST   | `/api/auth/register` |
| POST   | `/api/auth/login`    |
| GET    | `/api/auth/me`       |

### Organizations

| Method | Endpoint                                    |
| ------ | ------------------------------------------- |
| POST   | `/api/organizations`                        |
| GET    | `/api/organizations/:orgId`                 |
| GET    | `/api/organizations/:orgId/members`         |
| POST   | `/api/organizations/:orgId/members`         |
| PATCH  | `/api/organizations/:orgId/members/:userId` |
| DELETE | `/api/organizations/:orgId/members/:userId` |

### Projects

| Method | Endpoint                   |
| ------ | -------------------------- |
| POST   | `/api/projects`            |
| GET    | `/api/projects`            |
| GET    | `/api/projects/:projectId` |
| PATCH  | `/api/projects/:projectId` |
| DELETE | `/api/projects/:projectId` |

### Tasks

| Method | Endpoint                         |
| ------ | -------------------------------- |
| POST   | `/api/projects/:projectId/tasks` |
| GET    | `/api/projects/:projectId/tasks` |
| GET    | `/api/tasks/:taskId`             |
| PATCH  | `/api/tasks/:taskId`             |
| DELETE | `/api/tasks/:taskId`             |

### Comments

| Method | Endpoint                      |
| ------ | ----------------------------- |
| POST   | `/api/tasks/:taskId/comments` |
| GET    | `/api/tasks/:taskId/comments` |
| DELETE | `/api/comments/:commentId`    |

### AI

| Method | Endpoint                             |
| ------ | ------------------------------------ |
| GET    | `/api/ai/project/:projectId/data`    |
| POST   | `/api/ai/tasks`                      |
| POST   | `/api/ai/project/:projectId/summary` |

---

## 🔒 Security

- JWT-based authentication
- Password hashing
- Protected routes
- Role-based authorization
- Request validation
- Environment-based secrets
- Database access controls

Sensitive values, including API keys, database credentials and JWT secrets, should never be committed to Git.

---

## 🐳 Docker

Start infrastructure containers:

```bash
docker compose up -d
```

Stop containers:

```bash
docker compose down
```

View running containers:

```bash
docker ps
```

---

## 🎯 Project Highlights

- Multi-tenant project management architecture
- 25+ REST API endpoints
- JWT authentication and RBAC
- PostgreSQL relational database
- Redis caching and invalidation
- Docker-based backend infrastructure
- AWS multi-instance deployment
- Application Load Balancer
- CI/CD with GitHub Actions and SSM
- 42 automated backend tests
- AI task generation and project summaries
- API performance benchmarking

---

## 👨‍💻 Author

**Aryan**

Backend Developer | Full-Stack Developer

[GitHub](https://github.com/Aryanss02) | [LinkedIn](https://www.linkedin.com/in/aryan-singh-708828287/)

Built with Node.js, Express.js, React, PostgreSQL, Redis, Docker and AWS.
