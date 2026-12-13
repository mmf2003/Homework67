# Homework 66 — Express & MongoDB Atlas CRUD

A full-stack Node.js application demonstrating MongoDB CRUD operations, advanced database queries, field projection, authentication, role-based authorization, and an administrative dashboard.

This project extends Homework 65 by implementing complete MongoDB document management using Express.js, Mongoose, and MongoDB Atlas.

## Features

- MongoDB Atlas integration
- Mongoose schemas and validation
- Create single and multiple documents
- Update single and multiple documents
- Replace existing documents
- Delete single and multiple documents
- Advanced search and filtering
- Sorting and pagination
- MongoDB field projection
- REST API
- MVC architecture
- Passport.js authentication
- Session-based authentication
- Role-based authorization
- MongoDB administration dashboard
- Responsive interface
- Light and dark themes
- Centralized error handling
- Automated testing and code coverage

## Technologies

| Technology          | Purpose                   |
| ------------------- | ------------------------- |
| Node.js             | JavaScript runtime        |
| Express.js          | Web application framework |
| MongoDB Atlas       | Cloud database            |
| Mongoose            | MongoDB object modeling   |
| Passport.js         | Authentication            |
| Express Session     | Session management        |
| bcryptjs            | Password hashing          |
| EJS                 | HTML template engine      |
| Pug                 | HTML template engine      |
| Vanilla JavaScript  | Client-side functionality |
| CSS                 | Responsive styling        |
| Node.js Test Runner | Automated testing         |
| Supertest           | HTTP endpoint testing     |
| dotenv              | Environment configuration |

## Project Structure

```text
Homework66/
├── public/
│   ├── css/
│   │   ├── style.css
│   │   ├── profile.css
│   │   ├── database.css
│   │   └── databaseAdmin.css
│   └── js/
│       └── databaseAdmin.js
├── src/
│   ├── config/
│   │   └── database.js
│   ├── controllers/
│   │   ├── databaseController.js
│   │   └── articleCrudController.js
│   ├── data/
│   ├── middleware/
│   ├── models/
│   │   └── Article.js
│   ├── routes/
│   │   └── databaseRoutes.js
│   ├── seeds/
│   │   └── seedArticles.js
│   ├── services/
│   │   └── articleService.js
│   ├── utils/
│   │   ├── articleQuery.js
│   │   └── articleValidation.js
│   └── app.js
├── tests/
├── views/
│   ├── ejs/
│   │   ├── database.ejs
│   │   ├── databaseArticle.ejs
│   │   ├── databaseError.ejs
│   │   ├── databaseAdmin.ejs
│   │   └── partials/
│   └── pug/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── server.js
└── README.md
```

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/mmf2003/Homework66.git
cd Homework66
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file using `.env.example` as a template.

```env
PORT=3000
NODE_ENV=development

SESSION_SECRET=your_secure_session_secret
SESSION_MAX_AGE=604800000

ADMIN_NAME=Administrator
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_password

MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/homework66?retryWrites=true&w=majority&authSource=admin
```

Replace the MongoDB connection string with your actual MongoDB Atlas credentials.

Never commit the `.env` file or expose database credentials.

### 4. Configure MongoDB Atlas

1. Create a MongoDB Atlas cluster.
2. Create a database user with the required permissions.
3. Add your current IP address to the Network Access List.
4. Configure the MongoDB connection string.
5. Ensure the database user has read and write permissions.

### 5. Seed the database

```bash
npm run seed:articles
```

The seed script populates the articles collection with initial documents and avoids inserting duplicate article IDs.

### 6. Start the application

```bash
npm start
```

Development mode:

```bash
npm run dev
```

Application URL:

```text
http://localhost:3000
```

## Database Schema

The Article model contains the following fields:

| Field       | Type     | Description                   |
| ----------- | -------- | ----------------------------- |
| \_id        | ObjectId | MongoDB document identifier   |
| id          | Number   | Unique application article ID |
| title       | String   | Article title                 |
| description | String   | Short description             |
| content     | String   | Full article content          |
| author      | String   | Article author                |
| category    | String   | Article category              |
| createdAt   | Date     | Creation timestamp            |
| updatedAt   | Date     | Last modification timestamp   |

The schema includes required fields, string length validation, unique article IDs, timestamps, and database indexes.

## Application Architecture

The application follows the MVC architecture with an additional service layer.

```text
HTTP Request
    ↓
Express Router
    ↓
Authentication Middleware
    ↓
Authorization Middleware
    ↓
Controller
    ↓
Validation / Service Layer
    ↓
Mongoose Model
    ↓
MongoDB Atlas
```

Read operations are handled by the database controller. Write operations are handled by the article CRUD controller. The service layer manages database queries and document operations.

## Application Routes

| Method | Route                  | Description              |
| ------ | ---------------------- | ------------------------ |
| GET    | /                      | Application home         |
| GET    | /users                 | Users list               |
| GET    | /articles              | Original articles list   |
| GET    | /auth/login            | Login page               |
| GET    | /auth/register         | Registration page        |
| GET    | /auth/profile          | User profile             |
| GET    | /protected             | Protected resource       |
| GET    | /database              | MongoDB section redirect |
| GET    | /database/articles     | MongoDB articles page    |
| GET    | /database/articles/:id | Article details          |
| GET    | /database/admin        | Administration dashboard |

## MongoDB REST API

Base URL:

```text
http://localhost:3000/database/api/articles
```

| Method | Endpoint                    | MongoDB Operation | Access |
| ------ | --------------------------- | ----------------- | ------ |
| GET    | /database/api/articles      | find()            | Public |
| GET    | /database/api/articles/:id  | findOne()         | Public |
| POST   | /database/api/articles      | insertOne()       | Admin  |
| POST   | /database/api/articles/bulk | insertMany()      | Admin  |
| PATCH  | /database/api/articles/:id  | updateOne()       | Admin  |
| PATCH  | /database/api/articles/bulk | updateMany()      | Admin  |
| PUT    | /database/api/articles/:id  | replaceOne()      | Admin  |
| DELETE | /database/api/articles/:id  | deleteOne()       | Admin  |
| DELETE | /database/api/articles/bulk | deleteMany()      | Admin  |

The routes are defined in `src/routes/databaseRoutes.js`.

The examples below use test article IDs. Make sure these IDs are available before executing write operations.

Response examples are abbreviated for readability.

## 1. Read Articles — find()

Retrieves documents from the MongoDB articles collection.

**Request**

```http
GET /database/api/articles
```

**Example response**

```json
{
    "success": true,
    "source": "MongoDB Atlas",
    "count": 1,
    "articles": [
        {
            "id": 1,
            "title": "Getting Started with Node.js",
            "author": "Alex Johnson",
            "category": "Backend"
        }
    ]
}
```

The endpoint supports search, filtering, sorting, pagination, and field projection.

## 2. Read Single Article — findOne()

Retrieves an article by its application ID.

**Request**

```http
GET /database/api/articles/1
```

**Example response**

```json
{
    "success": true,
    "source": "MongoDB Atlas",
    "article": {
        "id": 1,
        "title": "Getting Started with Node.js",
        "author": "Alex Johnson",
        "category": "Backend"
    }
}
```

If the article does not exist, the server returns `404 Not Found`.

## 3. Create Single Article — insertOne()

Creates one new article in MongoDB.

**Request**

```http
POST /database/api/articles
Content-Type: application/json
```

**Request body**

```json
{
    "id": 100,
    "title": "Introduction to MongoDB",
    "description": "Learn MongoDB database fundamentals.",
    "content": "MongoDB is a NoSQL document-oriented database.",
    "author": "David Smith",
    "category": "Database"
}
```

**Expected response**

```json
{
    "success": true,
    "message": "Article created successfully.",
    "article": {
        "id": 100,
        "title": "Introduction to MongoDB"
    }
}
```

Expected status: `201 Created`.

Duplicate article IDs are rejected.

## 4. Create Multiple Articles — insertMany()

Creates multiple documents in a single operation.

**Request**

```http
POST /database/api/articles/bulk
Content-Type: application/json
```

**Request body**

```json
{
    "articles": [
        {
            "id": 101,
            "title": "MongoDB CRUD Operations",
            "description": "Learn database CRUD operations.",
            "content": "CRUD stands for Create, Read, Update and Delete.",
            "author": "John Smith",
            "category": "Database"
        },
        {
            "id": 102,
            "title": "MongoDB Advanced Queries",
            "description": "Learn advanced MongoDB queries.",
            "content": "MongoDB supports filtering, sorting and projection.",
            "author": "Emma Wilson",
            "category": "Database"
        }
    ]
}
```

**Expected response**

```json
{
    "success": true,
    "message": "Articles created successfully.",
    "insertedCount": 2
}
```

Expected status: `201 Created`.

## 5. Update Single Article — updateOne()

Updates selected fields of an existing document.

**Request**

```http
PATCH /database/api/articles/100
Content-Type: application/json
```

**Request body**

```json
{
    "title": "Updated MongoDB Article",
    "category": "Backend"
}
```

**Example response**

```json
{
    "success": true,
    "message": "Article updated successfully."
}
```

Expected status: `200 OK`.

Fields that are not included in the request remain unchanged.

## 6. Update Multiple Articles — updateMany()

Updates multiple documents using their article IDs.

**Request**

```http
PATCH /database/api/articles/bulk
Content-Type: application/json
```

**Request body**

```json
{
    "ids": [101, 102],
    "updates": {
        "category": "Advanced Database"
    }
}
```

**Example response**

```json
{
    "success": true,
    "message": "Articles updated successfully."
}
```

Expected status: `200 OK`.

Only documents matching the supplied IDs are updated.

## 7. Replace Single Article — replaceOne()

Replaces the contents of an existing article.

Unlike a partial update, replacement requires all editable article fields.

**Request**

```http
PUT /database/api/articles/100
Content-Type: application/json
```

**Request body**

```json
{
    "title": "Complete MongoDB Guide",
    "description": "A comprehensive guide to MongoDB.",
    "content": "This document replaces the previous article content.",
    "author": "David Smith",
    "category": "Database"
}
```

**Example response**

```json
{
    "success": true,
    "message": "Article replaced successfully."
}
```

Expected status: `200 OK`.

The article ID is determined by the route parameter.

## 8. Delete Single Article — deleteOne()

Deletes one article by its ID.

**Request**

```http
DELETE /database/api/articles/100
Content-Type: application/json
```

**Request body**

```json
{}
```

**Example response**

```json
{
    "success": true,
    "message": "Article deleted successfully."
}
```

Expected status: `200 OK`.

## 9. Delete Multiple Articles — deleteMany()

Deletes multiple documents using an explicit list of article IDs.

**Request**

```http
DELETE /database/api/articles/bulk
Content-Type: application/json
```

**Request body**

```json
{
    "ids": [101, 102]
}
```

**Example response**

```json
{
    "success": true,
    "message": "Articles deleted successfully."
}
```

Expected status: `200 OK`.

An explicit list of IDs prevents accidental deletion of the entire collection.

## Advanced Read Operations

### Search

Searches article titles, descriptions, and content.

```http
GET /database/api/articles?search=MongoDB
```

### Filter by category

```http
GET /database/api/articles?category=Backend
```

### Filter by author

```http
GET /database/api/articles?author=Alex%20Johnson
```

### Sorting

```http
GET /database/api/articles?sort=title_asc
```

Supported sorting options:

- id_asc
- id_desc
- newest
- oldest
- title_asc
- title_desc

### Pagination

```http
GET /database/api/articles?page=1&limit=12
```

Pagination metadata includes the current page, total pages, total documents, filtered document count, and navigation information.

### Combined query

```http
GET /database/api/articles?category=Backend&sort=title_asc&page=1&limit=6
```

## MongoDB Field Projection

Projection allows clients to retrieve only the required document fields.

### Multiple documents

```http
GET /database/api/articles?fields=title,author
```

### Single document

```http
GET /database/api/articles/1?fields=title,category
```

Projection reduces unnecessary data transfer and provides more flexible API responses.

Only supported article fields should be requested.

## Authentication and Authorization

Authentication is implemented using Passport.js and session cookies.

The application supports two roles:

| Role  | Permissions                                       |
| ----- | ------------------------------------------------- |
| Guest | Read public articles                              |
| User  | Read articles and access authenticated resources  |
| Admin | Read, create, update, replace and delete articles |

All MongoDB write operations require administrator privileges.

### Authentication errors

Unauthenticated request:

```json
{
    "success": false,
    "message": "Authentication required."
}
```

Expected status: `401 Unauthorized`.

Authenticated users without administrator privileges receive `403 Forbidden`.

## PowerShell API Example

Authenticate as an administrator and store the session.

```powershell
$credentials = @{
    email = "admin@example.com"
    password = "your_admin_password"
}

Invoke-WebRequest `
    -Uri "http://localhost:3000/auth/login" `
    -Method Post `
    -Body $credentials `
    -ContentType "application/x-www-form-urlencoded" `
    -SessionVariable session
```

Create an article:

```powershell
$article = @{
    id = 200
    title = "PowerShell API Test"
    description = "Testing MongoDB REST API."
    content = "This article was created using PowerShell."
    author = "Administrator"
    category = "Database"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://localhost:3000/database/api/articles" `
    -Method Post `
    -ContentType "application/json" `
    -Body $article `
    -WebSession $session
```

Read articles:

```powershell
Invoke-RestMethod `
    -Uri "http://localhost:3000/database/api/articles"
```

Delete the test article:

```powershell
Invoke-RestMethod `
    -Uri "http://localhost:3000/database/api/articles/200" `
    -Method Delete `
    -ContentType "application/json" `
    -Body "{}" `
    -WebSession $session
```

## Administration Dashboard

The MongoDB administration dashboard is available at:

```text
http://localhost:3000/database/admin
```

Administrator authentication is required.

Dashboard functionality:

- Create articles using a form
- Create multiple articles using JSON
- Edit existing articles
- Replace complete documents
- Delete individual articles
- Select multiple articles
- Perform bulk updates
- Perform bulk deletion
- Search articles
- Navigate between pages
- Display operation notifications
- Confirm destructive operations
- Switch between light and dark themes

The dashboard communicates with the REST API using the Fetch API and session-based authentication.

## Validation and Error Handling

The application validates incoming data before performing database operations.

Validation includes:

- Required fields
- Positive integer article IDs
- Unique article IDs
- String length restrictions
- Allowed update fields
- Bulk operation payloads
- Article ID arrays
- Projection parameters

### HTTP Status Codes

| Status | Description                   |
| ------ | ----------------------------- |
| 200    | Successful operation          |
| 201    | Document created              |
| 302    | Redirect                      |
| 400    | Invalid request data          |
| 401    | Authentication required       |
| 403    | Administrator access required |
| 404    | Document not found            |
| 409    | Duplicate article ID          |
| 415    | Unsupported media type        |
| 500    | Internal server error         |

Example duplicate ID response:

```json
{
    "success": false,
    "message": "Article ID already exists."
}
```

Example validation response:

```json
{
    "success": false,
    "message": "title must contain at least 3 characters."
}
```

## Testing

The project uses the built-in Node.js Test Runner and Supertest.

Run all automated tests:

```bash
npm test
```

Run tests with code coverage:

```bash
npm run test:coverage
```

Run individual test files:

```bash
node --test tests/articleValidation.test.js
node --test tests/articleDelete.test.js
node --test tests/articleProjection.test.js
node --test tests/databaseController.test.js
node --test tests/databaseAdmin.test.js
node --test tests/databaseAdminView.test.js
```

Test coverage includes:

- Article model validation
- CRUD operations
- Database services
- Controllers
- Search and filtering
- Pagination
- Field projection
- Authentication and authorization
- Administrative routes
- EJS templates
- Error handling
- Regression testing

Mock-based tests allow database-related functionality to be tested without modifying production MongoDB documents.

## Security

The application implements several security measures:

- Environment-based database credentials
- Password hashing
- Session-based authentication
- Administrator-only write operations
- Input validation
- Explicit bulk operation IDs
- Safe client-side DOM rendering
- Confirmation before document deletion
- Protected database configuration

For production deployment, additional measures such as CSRF protection, rate limiting, persistent session storage, HTTPS, and security headers are recommended.

## NPM Scripts

| Command               | Description                      |
| --------------------- | -------------------------------- |
| npm start             | Start the application            |
| npm run dev           | Start development mode           |
| npm run seed:articles | Populate the articles collection |
| npm test              | Run automated tests              |
| npm run test:coverage | Generate code coverage report    |

## Homework Requirements

- [x] Express.js and MongoDB Atlas integration
- [x] insertOne()
- [x] insertMany()
- [x] updateOne()
- [x] updateMany()
- [x] replaceOne()
- [x] deleteOne()
- [x] deleteMany()
- [x] find()
- [x] Field projection
- [x] REST API documentation
- [x] Request and response examples
- [x] Authentication and authorization
- [x] Administration dashboard
- [x] Automated tests

## Author

**GitHub:** https://github.com/mmf2003/Homework66.git

**Course:** Hillel IT School

**Project:** Homework 66

**Topic:** MongoDB CRUD Operations, Projection and REST API Development
