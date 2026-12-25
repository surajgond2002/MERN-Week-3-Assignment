# Smart Task Manager — MERN Week 3

**Student:** Surajkumar Gond  
**Branch:** Computer Engineering  
**Institution:** Smt. Indira Gandhi College of Engineering, Ghansoli  
**Course:** Skill Nexis — Full Stack Web Development (MERN)

## Objective
Extend the Week 2 task and notes REST API with an integrated React frontend, protected routing, shared session state, user management, image upload and task filtering. This repository uses a flat layout to simplify mobile GitHub uploads.

## Requirements and solutions
| Week 3 requirement | Implementation |
|---|---|
| Connect Week 2 API to React | Existing `/api/auth`, `/api/tasks`, `/api/notes` extended; Vite proxies `/api` to Express |
| Axios / Fetch | Fetch with JSON, bearer token and multipart FormData |
| React Router + protected routes | Login redirects for tasks, notes, images, profile |
| Context API / Redux | SessionContext with shared session and logout |
| Form validation | HTML checks plus server-side name, email, password, task and image validation |
| To-do CRUD | Add, list, update title, toggle completion, delete |
| Task filtering | All, pending, completed |
| Multer image upload | PNG/JPEG, max 2 MB, client preview and protected retrieval |
| REST API for users | Registration, read/update/delete own account; current password for changes |
| MongoDB / Mongoose | User, Task, Note and Image schemas |
| JWT | One-hour HS256 tokens, bcrypt password hashing, per-owner queries |
| Postman | Collection with positive and negative status assertions |

## Architecture
```text
React UI + Context + Router
         | Fetch / FormData
         v
Vite proxy /api -> Express REST API
         | JWT / validation / Multer
         v
Mongoose -> MongoDB (users, tasks, notes, images)
```

## Run locally on a computer
Prerequisites: supported Node.js 22+ (keep updated), npm, and a running local MongoDB or MongoDB Atlas database. Use a terminal in the extracted project folder.

1. Install dependencies: `npm install`
2. Copy `env.example` to `.env` (`cp env.example .env` on macOS/Linux, `Copy-Item env.example .env` in PowerShell). Set the MongoDB URI if needed. Generate a unique secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and replace the placeholder JWT_SECRET. Never upload your real `.env`.
3. Terminal 1: `npm run server` (API at http://localhost:5000/api/health).
4. Terminal 2: `npm run dev` (open http://localhost:5173).
5. Register a disposable account, log in, create tasks, edit and filter them, upload a small image, and test your profile. Refreshing signs you out (session is kept in memory by design).
6. Optional: `npm run build` then `npm run preview` (keep API running, open http://localhost:4173).

## API reference
Base URL: `http://localhost:5000/api`. All routes except health, registration and login require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | API status |
| POST | /auth/register | Create user, return token |
| POST | /auth/login | Login, return token |
| GET / PUT / DELETE | /users/me | Read / update / delete own profile |
| GET / POST | /tasks | List / create tasks |
| GET / PUT / DELETE | /tasks/:id | Read / update / delete task |
| GET / POST | /notes | List / create notes |
| GET / PUT / DELETE | /notes/:id | Read / update / delete note |
| GET / POST | /images | List / upload image (field `image`) |
| GET / DELETE | /images/:id | Read / delete own image |

Task body: `{ "title": "Finish assignment", "completed": false }`. Profile update requires name, email and current password; delete requires current password. Images are stored as small binary documents, not publicly exposed files.

## Postman testing
Import `Week3_Postman_Collection.json`. Run requests in order, selecting a real PNG/JPEG under request 18's form-data image field before sending. Registration generates a unique test email. Token and record IDs are captured automatically. Final account deletion removes only the disposable test account. Expected statuses are assertions, not recorded successful tests. Check actual results and repeat with another test account to confirm private records cannot be accessed across accounts.

## Testing and limitations
Static JavaScript syntax and JSX parse checks were performed; JSON and ZIP integrity were checked. Dependency installation, MongoDB integration, browser execution and Postman requests have not been run in the creation environment. This is a local educational project, not a hosted or production-ready service. Use separate test credentials and do not commit secrets. Image quota is an educational per-account guard, not a concurrency-safe production quota. Before public deployment add rate limits, HTTPS and deployment-specific security controls. Multer minimum 2.5.0 and body-parser minimum 1.20.9 selected based on the Express October 2026 security release: https://expressjs.com/en/blog/2026-10-31-security-releases/.
